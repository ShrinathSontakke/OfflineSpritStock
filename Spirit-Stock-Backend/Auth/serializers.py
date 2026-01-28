from rest_framework import serializers
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core import exceptions
from rest_framework_simplejwt.tokens import RefreshToken
from .models import OTP, User, UserApproval
from .utils import send_otp_email
from django.db.models import Q

User = get_user_model()

class UserRegistrationSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True,
        required=True,
        style={'input_type': 'password'},
        trim_whitespace=False
    )
    password2 = serializers.CharField(
        write_only=True,
        required=True,
        style={'input_type': 'password'},
        trim_whitespace=False
    )
    
    class Meta:
        model = User
        fields = ('email', 'username', 'password', 'password2', 'first_name', 'last_name', 'shop_name', 'role')
        extra_kwargs = {
            'first_name': {'required': True},
            'last_name': {'required': True},
            'email': {'required': True},
            'username': {'required': True},
            'shop_name': {'required': True},
            'role': {'required': True}
        }
    
    def validate(self, attrs):
        # Check if passwords match
        if attrs['password'] != attrs['password2']:
            raise serializers.ValidationError(
                {"password": "Password fields didn't match."},
                code='password_mismatch'
            )
        
        # Validate password strength
        try:
            validate_password(attrs['password'])
        except exceptions.ValidationError as e:
            raise serializers.ValidationError(
                {'password': list(e.messages)},
                code='password_validation'
            )
        
        # OPTIMIZATION: Single database query to check both email and username existence
        email = attrs['email'].lower()
        username = attrs['username']
        
        existing_user = User.objects.filter(
            Q(email__iexact=email) | Q(username__iexact=username)
        ).values_list('email', 'username').first()
        
        if existing_user:
            existing_email, existing_username = existing_user
            errors = {}
            
            if existing_email and existing_email.lower() == email:
                errors['email'] = 'A user with this email already exists.'
            
            if existing_username and existing_username.lower() == username.lower():
                errors['username'] = 'A user with this username already exists.'
            
            if errors:
                raise serializers.ValidationError(errors)
        
        # Validate role
        role = attrs.get('role')
        if role not in ['shop_owner', 'manager']:
            raise serializers.ValidationError(
                {'role': 'Invalid role. Only shop_owner and manager roles are allowed for registration.'},
                code='invalid_role'
            )
        
        # SHOP NAME VALIDATION: For managers, validate that the shop exists and is owned by an approved shop owner
        if role == 'manager':
            shop_name = attrs.get('shop_name')
            if not shop_name or not shop_name.strip():
                raise serializers.ValidationError(
                    {'shop_name': 'Shop name is required for manager registration.'},
                    code='shop_name_required'
                )
            
            # Check if the shop exists and is owned by an approved shop owner
            shop_owner_exists = User.objects.filter(
                shop_name=shop_name.strip(),
                role='shop_owner',
                is_active=True,
                approval_status='approved'
            ).exists()
            
            if not shop_owner_exists:
                raise serializers.ValidationError(
                    {'shop_name': 'Shop not found. Please enter a valid shop name that exists in our system.'},
                    code='shop_not_found'
                )
        
        # SHOP NAME VALIDATION: For shop owners, ensure shop name is not empty
        elif role == 'shop_owner':
            shop_name = attrs.get('shop_name')
            if not shop_name or not shop_name.strip():
                raise serializers.ValidationError(
                    {'shop_name': 'Shop name is required for shop owner registration.'},
                    code='shop_name_required'
                )
        
        return attrs
    
    def create(self, validated_data):
        """Create and return a new user with hashed password"""
        validated_data.pop('password2')  # Remove password2 before creation
        
        # Trim shop name to remove leading/trailing whitespace
        if 'shop_name' in validated_data:
            validated_data['shop_name'] = validated_data['shop_name'].strip()
        
        user = User.objects.create_user(
            **validated_data,
            is_active=False,  # User not active until approval and OTP verification
            approval_status='pending'
        )
        return user

class VerifyRegistrationSerializer(serializers.Serializer):
    email = serializers.EmailField(required=True)
    otp = serializers.CharField(
        max_length=6,
        min_length=6,
        required=True,
        trim_whitespace=False
    )
    
    def validate(self, attrs):
        email = attrs.get('email').lower()
        otp_code = attrs.get('otp')
        
        try:
            user = User.objects.get(email__iexact=email)
            otp = OTP.objects.get(
                user=user,
                otp=otp_code,
                purpose='register',
                is_used=False
            )
            
            if not otp.is_valid():
                raise serializers.ValidationError(
                    "OTP has expired or is invalid",
                    code='otp_expired'
                )
            
            # Add user and otp to validated data for use in view
            attrs['user'] = user
            attrs['otp_obj'] = otp
            return attrs
            
        except User.DoesNotExist:
            raise serializers.ValidationError(
                "User with this email does not exist",
                code='user_not_found'
            )
        except OTP.DoesNotExist:
            raise serializers.ValidationError(
                "Invalid OTP",
                code='invalid_otp'
            )

class UserLoginSerializer(serializers.Serializer):
    email = serializers.EmailField(required=True)
    otp = serializers.CharField(
        max_length=6,
        min_length=6,
        required=False,
        trim_whitespace=False
    )
    
    def validate(self, attrs):
        email = attrs.get('email').lower()
        
        try:
            user = User.objects.get(email__iexact=email)
            
            if not user.is_active:
                raise serializers.ValidationError(
                    "Account is not active. Please verify your email.",
                    code='account_inactive'
                )
            
            # First step - request OTP
            if 'otp' not in attrs:
                send_otp_email(user.email, 'login')
                raise serializers.ValidationError(
                    "OTP sent to your email",
                    code='otp_sent'
                )
            
            # Second step - verify OTP
            otp_code = attrs.get('otp')
            try:
                otp = OTP.objects.get(
                    user=user,
                    otp=otp_code,
                    purpose='login',
                    is_used=False
                )
                
                if not otp.is_valid():
                    raise serializers.ValidationError(
                        "OTP has expired or is invalid",
                        code='otp_expired'
                    )
                
                # Mark OTP as used
                otp.is_used = True
                otp.save()
                
                # Generate tokens
                refresh = RefreshToken.for_user(user)
                return {
                    'email': user.email,
                    'access': str(refresh.access_token),
                    'refresh': str(refresh),
                    'user_id': user.id,
                    'username': user.username
                }
                
            except OTP.DoesNotExist:
                raise serializers.ValidationError(
                    "Invalid OTP",
                    code='invalid_otp'
                )
                
        except User.DoesNotExist:
            raise serializers.ValidationError(
                "User with this email does not exist",
                code='user_not_found'
            )

class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField(required=True)
    
    def validate_email(self, value):
        email = value.lower()
        if not User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError(
                "User with this email does not exist",
                code='user_not_found'
            )
        return email

class PasswordResetConfirmSerializer(serializers.Serializer):
    email = serializers.EmailField(required=True)
    otp = serializers.CharField(
        max_length=6,
        min_length=6,
        required=True,
        trim_whitespace=False
    )
    password = serializers.CharField(
        write_only=True,
        required=True,
        style={'input_type': 'password'},
        trim_whitespace=False
    )
    password2 = serializers.CharField(
        write_only=True,
        required=True,
        style={'input_type': 'password'},
        trim_whitespace=False
    )
    
    def validate(self, attrs):
        # Check if passwords match
        if attrs['password'] != attrs['password2']:
            raise serializers.ValidationError(
                {"password": "Password fields didn't match."},
                code='password_mismatch'
            )
        
        # Validate password strength
        try:
            validate_password(attrs['password'])
        except exceptions.ValidationError as e:
            raise serializers.ValidationError(
                {'password': list(e.messages)},
                code='password_validation'
            )
        
        email = attrs.get('email').lower()
        otp_code = attrs.get('otp')
        
        try:
            user = User.objects.get(email__iexact=email)
            otp = OTP.objects.get(
                user=user,
                otp=otp_code,
                purpose='reset',
                is_used=False
            )
            
            if not otp.is_valid():
                raise serializers.ValidationError(
                    "OTP has expired or is invalid",
                    code='otp_expired'
                )
            
            # Add user and otp to validated data for use in view
            attrs['user'] = user
            attrs['otp_obj'] = otp
            return attrs
            
        except User.DoesNotExist:
            raise serializers.ValidationError(
                "User with this email does not exist",
                code='user_not_found'
            )
        except OTP.DoesNotExist:
            raise serializers.ValidationError(
                "Invalid OTP",
                code='invalid_otp'
            )

class UserSerializer(serializers.ModelSerializer):
    role_display = serializers.CharField(source='get_role_display', read_only=True)
    approval_status_display = serializers.CharField(source='get_approval_status_display', read_only=True)
    approved_by_email = serializers.CharField(source='approved_by.email', read_only=True)
    
    class Meta:
        model = User
        fields = (
            'id', 'email', 'username', 'first_name', 'last_name', 'shop_name',
            'role', 'role_display', 'is_active', 'is_verified',
            'approval_status', 'approval_status_display', 'approved_by_email',
            'approval_date', 'rejection_reason'
        )
        read_only_fields = ('id', 'email', 'username', 'role', 'approval_status', 'approved_by_email', 'approval_date')

class UserApprovalSerializer(serializers.ModelSerializer):
    user_email = serializers.CharField(source='user.email', read_only=True)
    user_username = serializers.CharField(source='user.username', read_only=True)
    user_role = serializers.CharField(source='user.role', read_only=True)
    user_shop_name = serializers.CharField(source='user.shop_name', read_only=True)
    requested_by_email = serializers.CharField(source='requested_by.email', read_only=True)
    approved_by_email = serializers.CharField(source='approved_by.email', read_only=True)
    
    class Meta:
        model = UserApproval
        fields = (
            'id', 'user_email', 'user_username', 'user_role', 'user_shop_name',
            'requested_by_email', 'requested_at', 'status', 'notes',
            'approved_by_email', 'approved_at', 'rejection_reason'
        )
        read_only_fields = ('id', 'user_email', 'user_username', 'user_role', 'user_shop_name', 
                           'requested_by_email', 'requested_at', 'approved_by_email', 'approved_at')

class ApproveUserSerializer(serializers.Serializer):
    action = serializers.ChoiceField(choices=['approve', 'reject'], required=True)
    rejection_reason = serializers.CharField(required=False, allow_blank=True)
    notes = serializers.CharField(required=False, allow_blank=True)

class PendingApprovalsSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = (
            'id', 'email', 'username', 'first_name', 'last_name', 
            'shop_name', 'role', 'date_joined'
        )

class ShopNameSerializer(serializers.Serializer):
    """Serializer for shop names dropdown"""
    id = serializers.IntegerField(source='pk')
    shop_name = serializers.CharField()
    email = serializers.EmailField()
    role = serializers.CharField()
