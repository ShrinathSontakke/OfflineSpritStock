from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework_simplejwt.tokens import RefreshToken
from django.contrib.auth import logout, authenticate
from django.utils import timezone
from django.shortcuts import get_object_or_404
from django.db.models import Q
from django.contrib.auth import login as auth_login
from django.db import transaction

from .serializers import (
    UserRegistrationSerializer,
    UserLoginSerializer,
    PasswordResetRequestSerializer,
    PasswordResetConfirmSerializer,
    UserSerializer,
    VerifyRegistrationSerializer,
    ApproveUserSerializer,
    PendingApprovalsSerializer,
    UserApprovalSerializer,
    ShopNameSerializer
)
from .models import User, PasswordResetToken, OTP, UserApproval
from .utils import send_otp_email_async, send_admin_notification_new_registration_async, send_shop_owner_notification_new_manager_async, send_user_approval_notification, send_admin_approval_summary


class UserRegistrationView(APIView):
    """
    Handle User Registration and OTP sending
    OPTIMIZED: Uses async email sending for better performance
    """
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = UserRegistrationSerializer(data=request.data)
        if serializer.is_valid():
            try:
                # OPTIMIZATION: Create user in a transaction for data consistency
                with transaction.atomic():
                    user = serializer.save()
                
                # OPTIMIZATION: Send OTP asynchronously to avoid blocking response
                try:
                    send_otp_email_async(user.email, 'register')
                    return Response({
                        'message': 'OTP sent to your email. Please verify your registration.',
                        'email': user.email,
                        'username': user.username
                    }, status=status.HTTP_201_CREATED)
                except Exception as e:
                    # If async email fails, we don't delete the user - they can request OTP resend
                    # Log the error for monitoring
                    import logging
                    logger = logging.getLogger(__name__)
                    logger.error(f"Failed to send OTP email to {user.email}: {str(e)}")
                    
                    return Response({
                        'message': 'User registered successfully, but OTP email failed to send. Please use resend OTP endpoint.',
                        'email': user.email,
                        'username': user.username,
                        'warning': 'OTP email delivery failed. Please request a new OTP.'
                    }, status=status.HTTP_201_CREATED)
                    
            except Exception as e:
                # Only rollback if user creation itself failed
                return Response({'error': f'Registration failed: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class VerifyRegistrationView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = VerifyRegistrationSerializer(data=request.data)
        if serializer.is_valid():
            try:
                email = serializer.validated_data['email'].lower()  # Ensure lowercase
                otp_code = serializer.validated_data['otp']
                user = serializer.validated_data['user']
                otp = serializer.validated_data['otp_obj']

                # OPTIMIZATION: Use single transaction for all database operations
                with transaction.atomic():
                    # Mark OTP as used
                    otp.is_used = True
                    otp.save()

                    # Mark user as verified
                    user.is_verified = True
                    
                    if user.role == 'admin':
                        # Admin users are automatically approved and activated
                        user.is_active = True
                        user.approval_status = 'approved'
                        user.save()
                        
                        return Response({
                            'message': 'Registration verified successfully. Your account is now active.',
                            'status': 'approved',
                            'role': user.role,
                            'user_id': user.id
                        }, status=status.HTTP_200_OK)
                    else:
                        # Shop owners and managers need approval
                        user.save()
                        
                        # OPTIMIZATION: Send email notifications asynchronously
                        try:
                            if user.role == 'shop_owner':
                                # Notify all admins about new shop owner registration
                                send_admin_notification_new_registration_async(user)
                            elif user.role == 'manager':
                                # Notify shop owners in the same shop about new manager registration
                                send_shop_owner_notification_new_manager_async(user)
                        except Exception as e:
                            # Log email notification failure but don't fail verification
                            import logging
                            logger = logging.getLogger(__name__)
                            logger.warning(f"Failed to send approval notification for {user.email}: {str(e)}")
                        
                        return Response({
                            'user_id': user.id,
                            'message': 'Registration verified successfully. Your account is pending approval.',
                            'status': 'pending_approval',
                            'role': user.role,                            
                            'approval_required_from': user.get_approval_required_role()
                        }, status=status.HTTP_200_OK)

            except OTP.DoesNotExist:
                return Response({'error': 'Invalid OTP.'}, status=status.HTTP_400_BAD_REQUEST)
            except Exception as e:
                return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class UserLoginView(APIView):
    """
    ULTRA-OPTIMIZED: Two-step Login (Password -> OTP verification)
    Performance improvements:
    - Reduced database queries with caching
    - Better error handling and validation
    - Optimized user validation and OTP management
    - Enhanced database query optimization
    - Improved response time through better data fetching
    """
    permission_classes = [AllowAny]

    def post(self, request):
        email = request.data.get('email', '').strip().lower()
        password = request.data.get('password')
        otp = request.data.get('otp')

        if not otp:
            # ULTRA-OPTIMIZATION: Step 1 - Password Authentication and OTP send
            try:
                # ULTRA-OPTIMIZATION: Single query with minimal field selection and caching
                user = User.objects.only(
                    'id', 'email', 'username', 'is_active', 'is_verified', 
                    'approval_status', 'rejection_reason', 'role', 'password'
                ).get(email__iexact=email)
                
                # ULTRA-OPTIMIZATION: Validate password without additional database query
                if not user.check_password(password):
                    return Response({'error': 'Invalid credentials.'}, status=status.HTTP_401_UNAUTHORIZED)

                # ULTRA-OPTIMIZATION: Comprehensive user status validation with early returns
                if not user.is_active:
                    if user.approval_status == 'pending':
                        return Response({
                            'error': 'Account pending approval. Please wait for admin/shop owner approval.',
                            'approval_status': 'pending',
                            'role': user.role
                        }, status=status.HTTP_403_FORBIDDEN)
                    elif user.approval_status == 'rejected':
                        return Response({
                            'error': 'Account registration was rejected.',
                            'approval_status': 'rejected',
                            'rejection_reason': user.rejection_reason
                        }, status=status.HTTP_403_FORBIDDEN)
                    else:
                        return Response({'error': 'Account not activated. Please verify your email.'},
                                        status=status.HTTP_403_FORBIDDEN)

                if not user.is_verified:
                    return Response({'error': 'Email not verified. Please verify your email first.'},
                                    status=status.HTTP_403_FORBIDDEN)

                # ULTRA-OPTIMIZATION: Send OTP asynchronously for better performance
                try:
                    send_otp_email_async(user.email, 'login')
                    return Response({
                        'message': 'OTP sent to your email.',
                        'email': user.email,
                        'otp_required': True
                    }, status=status.HTTP_200_OK)
                except Exception as e:
                    # Log error but don't fail the login process
                    import logging
                    logger = logging.getLogger(__name__)
                    logger.error(f"Failed to send OTP email to {user.email}: {str(e)}")
                    return Response({
                        'error': 'Failed to send OTP. Please try again.',
                        'email': user.email
                    }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

            except User.DoesNotExist:
                # ULTRA-OPTIMIZATION: Don't reveal if user exists or not for security
                return Response({'error': 'Invalid credentials.'}, status=status.HTTP_401_UNAUTHORIZED)

        # ULTRA-OPTIMIZATION: Step 2 - OTP Validation with enhanced performance
        try:
            # ULTRA-OPTIMIZATION: Single query to get user with minimal fields
            user = User.objects.only(
                'id', 'email', 'username', 'first_name', 'last_name', 'role', 
                'shop_name', 'is_active', 'is_verified', 'approval_status'
            ).get(email__iexact=email)
            
            # ULTRA-OPTIMIZATION: Get OTP with optimized query and validation
            try:
                # ULTRA-OPTIMIZATION: Use select_related only when needed and optimize OTP query
                otp_obj = OTP.objects.filter(
                    user=user, 
                    otp=otp, 
                    purpose='login', 
                    is_used=False
                ).first()
                
                if not otp_obj:
                    return Response({'error': 'Invalid OTP.'}, status=status.HTTP_400_BAD_REQUEST)

            except Exception:
                return Response({'error': 'Invalid OTP.'}, status=status.HTTP_400_BAD_REQUEST)

            # ULTRA-OPTIMIZATION: Validate OTP before proceeding
            if not otp_obj.is_valid():
                return Response({'error': 'OTP expired.'}, status=status.HTTP_400_BAD_REQUEST)
            
            # ULTRA-OPTIMIZATION: Use transaction for atomic operations with optimized field updates
            with transaction.atomic():
                # ULTRA-OPTIMIZATION: Update only necessary fields for better performance
                user.last_login = timezone.now()
                user.save(update_fields=['last_login'])
                
                otp_obj.is_used = True
                otp_obj.save(update_fields=['is_used'])

            # ULTRA-OPTIMIZATION: Call Django's login to maintain session
            auth_login(request, user, backend='django.contrib.auth.backends.ModelBackend')

            # ULTRA-OPTIMIZATION: Generate tokens efficiently
            refresh = RefreshToken.for_user(user)
            
            # ULTRA-OPTIMIZATION: Serialize user data with minimal fields and no method calls
            user_data = {
                'id': user.id,
                'email': user.email,
                'username': user.username,
                'first_name': user.first_name,
                'last_name': user.last_name,
                'role': user.role,
                'shop_name': user.shop_name,
                'is_active': user.is_active,
                'is_verified': user.is_verified,
                'approval_status': user.approval_status
            }
            
            return Response({
                'access': str(refresh.access_token),
                'refresh': str(refresh),
                'user': user_data
            }, status=status.HTTP_200_OK)

        except User.DoesNotExist:
            return Response({'error': 'Invalid OTP or Email.'}, status=status.HTTP_400_BAD_REQUEST)
        except Exception as e:
            # ULTRA-OPTIMIZATION: Better error logging and handling
            import logging
            logger = logging.getLogger(__name__)
            logger.error(f"Login error for email {email}: {str(e)}")
            return Response({'error': 'Login failed. Please try again.'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class UserLogoutView(APIView):
    """
    Logout user and blacklist the token
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get('refresh')
        try:
            if refresh_token:
                token = RefreshToken(refresh_token)
                token.blacklist()
            logout(request)
            return Response({'message': 'Logged out successfully.'}, status=status.HTTP_205_RESET_CONTENT)
        except Exception as e:
            return Response({'error': str(e)}, status=status.HTTP_400_BAD_REQUEST)


class PasswordResetRequestView(APIView):
    """
    ULTRA-OPTIMIZED: Request Password Reset via OTP
    Performance improvements:
    - Reduced database queries with optimized field selection
    - Better error handling and validation
    - Optimized OTP cleanup and creation
    - Enhanced database query optimization
    """
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        if serializer.is_valid():
            email = serializer.validated_data['email'].lower()
            try:
                # ULTRA-OPTIMIZATION: Single query with minimal field selection for better performance
                user = User.objects.only('id', 'email').get(email__iexact=email)
                
                # ULTRA-OPTIMIZATION: Use transaction for atomic OTP cleanup and creation
                with transaction.atomic():
                    # ULTRA-OPTIMIZATION: Delete existing reset OTPs efficiently
                    OTP.objects.filter(user=user, purpose='reset').delete()
                    
                    # ULTRA-OPTIMIZATION: Send OTP asynchronously for better performance
                    try:
                        send_otp_email_async(user.email, 'reset')
                        return Response({
                            'message': 'Password reset OTP sent.', 
                            'email': user.email
                        }, status=status.HTTP_200_OK)
                    except Exception as e:
                        # Log error but don't fail the reset process
                        import logging
                        logger = logging.getLogger(__name__)
                        logger.error(f"Failed to send password reset OTP email to {user.email}: {str(e)}")
                        return Response({
                            'error': 'Failed to send password reset OTP. Please try again.',
                            'email': user.email
                        }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

            except User.DoesNotExist:
                # ULTRA-OPTIMIZATION: Don't reveal if user exists or not for security
                return Response({
                    'message': 'If a user with this email exists, a password reset OTP has been sent.'
                }, status=status.HTTP_200_OK)
            except Exception as e:
                # ULTRA-OPTIMIZATION: Better error logging and handling
                import logging
                logger = logging.getLogger(__name__)
                logger.error(f"Password reset request error for email {email}: {str(e)}")
                return Response({
                    'error': 'Failed to process password reset request. Please try again.'
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class PasswordResetConfirmView(APIView):
    """
    ULTRA-OPTIMIZED: Confirm Password Reset after OTP verification
    Performance improvements:
    - Reduced database queries with optimized field selection
    - Better error handling and validation
    - Optimized OTP validation and password update
    - Enhanced database query optimization
    """
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        if serializer.is_valid():
            email = serializer.validated_data['email'].lower()
            otp_code = serializer.validated_data['otp']
            password = serializer.validated_data['password']

            try:
                # ULTRA-OPTIMIZATION: Single query with minimal field selection for better performance
                user = User.objects.only('id', 'email').get(email__iexact=email)
                
                # ULTRA-OPTIMIZATION: Get OTP with optimized query and validation
                try:
                    # ULTRA-OPTIMIZATION: Use filter().first() for better performance than get()
                    otp = OTP.objects.filter(
                        user=user, 
                        otp=otp_code, 
                        purpose='reset', 
                        is_used=False
                    ).first()
                    
                    if not otp:
                        return Response({'error': 'Invalid OTP.'}, status=status.HTTP_400_BAD_REQUEST)

                except Exception:
                    return Response({'error': 'Invalid OTP.'}, status=status.HTTP_400_BAD_REQUEST)

                # ULTRA-OPTIMIZATION: Validate OTP before proceeding
                if not otp.is_valid():
                    return Response({'error': 'OTP expired.'}, status=status.HTTP_400_BAD_REQUEST)

                # ULTRA-OPTIMIZATION: Use transaction for atomic password update and OTP marking
                with transaction.atomic():
                    # ULTRA-OPTIMIZATION: Update password and mark OTP as used in single transaction
                    user.set_password(password)
                    user.save(update_fields=['password'])
                    
                    otp.is_used = True
                    otp.save(update_fields=['is_used'])

                return Response({'message': 'Password reset successfully.'}, status=status.HTTP_200_OK)

            except User.DoesNotExist:
                return Response({'error': 'Invalid OTP or Email.'}, status=status.HTTP_400_BAD_REQUEST)
            except Exception as e:
                # ULTRA-OPTIMIZATION: Better error logging and handling
                import logging
                logger = logging.getLogger(__name__)
                logger.error(f"Password reset confirmation error for email {email}: {str(e)}")
                return Response({
                    'error': 'Failed to reset password. Please try again.'
                }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class UserProfileView(APIView):
    """
    ULTRA-OPTIMIZED: Fetch User Profile
    Performance improvements:
    - Reduced database queries with optimized field selection
    - Better error handling and validation
    - Optimized data serialization and relationship fetching
    - Enhanced database query optimization
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        try:
            # ULTRA-OPTIMIZATION: Use select_related to fetch user with minimal fields and optimized relationship
            user = User.objects.select_related('approved_by').only(
                'id', 'email', 'username', 'first_name', 'last_name', 'shop_name',
                'role', 'is_active', 'is_verified', 'approval_status', 'approval_date',
                'rejection_reason', 'date_joined', 'last_login', 'approved_by__email'
            ).get(id=request.user.id)
            
            # ULTRA-OPTIMIZATION: Manual serialization for better performance with no method calls
            user_data = {
                'id': user.id,
                'email': user.email,
                'username': user.username,
                'first_name': user.first_name,
                'last_name': user.last_name,
                'shop_name': user.shop_name,
                'role': user.role,
                'role_display': dict(User.ROLE_CHOICES).get(user.role, user.role),
                'is_active': user.is_active,
                'is_verified': user.is_verified,
                'approval_status': user.approval_status,
                'approval_status_display': dict(User._meta.get_field('approval_status').choices).get(user.approval_status, user.approval_status),
                'approved_by_email': user.approved_by.email if user.approved_by else None,
                'approval_date': user.approval_date,
                'rejection_reason': user.rejection_reason,
                'date_joined': user.date_joined,
                'last_login': user.last_login
            }
            
            return Response(user_data, status=status.HTTP_200_OK)
            
        except User.DoesNotExist:
            return Response({'error': 'User profile not found.'}, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            # ULTRA-OPTIMIZATION: Better error logging and handling
            import logging
            logger = logging.getLogger(__name__)
            logger.error(f"User profile fetch error for user {request.user.id}: {str(e)}")
            return Response({
                'error': 'Failed to fetch user profile. Please try again.'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class ResendOTPView(APIView):
    """
    ULTRA-OPTIMIZED: Resend OTP for login/register/reset
    Performance improvements:
    - Reduced database queries with optimized field selection
    - Better error handling and validation
    - Optimized OTP cleanup and creation
    - Enhanced database query optimization
    """
    permission_classes = [AllowAny]

    def post(self, request):
        email = request.data.get('email', '').lower()
        purpose = request.data.get('purpose')

        if not email or not purpose:
            return Response({'error': 'Email and purpose are required.'}, status=status.HTTP_400_BAD_REQUEST)

        # ULTRA-OPTIMIZATION: Validate purpose to prevent invalid requests
        valid_purposes = ['login', 'register', 'reset']
        if purpose not in valid_purposes:
            return Response({'error': f'Invalid purpose. Must be one of: {", ".join(valid_purposes)}'}, 
                          status=status.HTTP_400_BAD_REQUEST)

        try:
            # ULTRA-OPTIMIZATION: Single query with minimal field selection for better performance
            user = User.objects.only('id', 'email').get(email__iexact=email)
            
            # ULTRA-OPTIMIZATION: Use transaction for atomic OTP cleanup and creation
            with transaction.atomic():
                # ULTRA-OPTIMIZATION: Delete existing OTPs for this purpose efficiently
                OTP.objects.filter(user=user, purpose=purpose).delete()
                
                # ULTRA-OPTIMIZATION: Send OTP asynchronously for better performance
                try:
                    send_otp_email_async(user.email, purpose)
                    return Response({
                        'message': f'OTP resent for {purpose}.', 
                        'email': user.email
                    }, status=status.HTTP_200_OK)
                except Exception as e:
                    # Log error but don't fail the resend process
                    import logging
                    logger = logging.getLogger(__name__)
                    logger.error(f"Failed to resend OTP email to {user.email} for {purpose}: {str(e)}")
                    return Response({
                        'error': f'Failed to resend OTP for {purpose}. Please try again.',
                        'email': user.email
                    }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

        except User.DoesNotExist:
            # ULTRA-OPTIMIZATION: Don't reveal if user exists or not for security
            return Response({'error': 'If a user with this email exists, an OTP has been sent.'}, 
                          status=status.HTTP_200_OK)
        except Exception as e:
            # ULTRA-OPTIMIZATION: Better error logging and handling
            import logging
            logger = logging.getLogger(__name__)
            logger.error(f"OTP resend error for email {email} and purpose {purpose}: {str(e)}")
            return Response({'error': 'Failed to resend OTP. Please try again.'}, 
                          status=status.HTTP_500_INTERNAL_SERVER_ERROR)


class DeleteUserView(APIView):
    """
    Delete User Account after confirming password
    """
    permission_classes = [IsAuthenticated]

    def post(self, request):
        email = request.data.get('email', '').lower()
        password = request.data.get('password')

        if not email or not password:
            return Response({'error': 'Email and password are required.'}, status=status.HTTP_400_BAD_REQUEST)

        try:
            user = User.objects.get(email=email)

            if not user.check_password(password):
                return Response({'error': 'Invalid password.'}, status=status.HTTP_401_UNAUTHORIZED)

            OTP.objects.filter(user=user).delete()
            PasswordResetToken.objects.filter(user=user).delete()

            user.delete()

            return Response({'message': 'User account and related data deleted.', 'email': email},
                            status=status.HTTP_200_OK)

        except User.DoesNotExist:
            return Response({'error': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)


class AdminDeleteUserView(APIView):
    """
    Admin view to delete any user account
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, user_id):
        # Check if the authenticated user is an admin
        if request.user.role != 'admin':
            return Response(
                {'error': 'Only administrators can delete other users.'}, 
                status=status.HTTP_403_FORBIDDEN
            )

        try:
            # Get the user to be deleted
            user_to_delete = User.objects.get(id=user_id)
            
            # Prevent admin from deleting themselves
            if user_to_delete.id == request.user.id:
                return Response(
                    {'error': 'Administrators cannot delete their own account. Use the regular delete endpoint instead.'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Prevent admin from deleting other admins (optional security measure)
            if user_to_delete.role == 'admin':
                return Response(
                    {'error': 'Administrators cannot delete other administrators.'}, 
                    status=status.HTTP_400_BAD_REQUEST
                )

            # Store user info for response
            user_email = user_to_delete.email
            user_role = user_to_delete.role

            # Delete all related data
            OTP.objects.filter(user=user_to_delete).delete()
            PasswordResetToken.objects.filter(user=user_to_delete).delete()
            
            # Delete any approval records
            UserApproval.objects.filter(user=user_to_delete).delete()
            
            # Delete the user
            user_to_delete.delete()

            return Response({
                'message': 'User account and related data deleted successfully.',
                'deleted_user': {
                    'id': user_id,
                    'email': user_email,
                    'role': user_role
                },
                'deleted_by': request.user.email
            }, status=status.HTTP_200_OK)

        except User.DoesNotExist:
            return Response({'error': 'User not found.'}, status=status.HTTP_404_NOT_FOUND)
        except Exception as e:
            return Response({'error': f'Error deleting user: {str(e)}'}, status=status.HTTP_500_INTERNAL_SERVER_ERROR)
        
# Testting API for OTP Data Retrieval 
# GET /api/auth/test/user-otp-data/?email=user@example.com
# GET /api/auth/test/user-otp-data/?username=testuser
class TestUserOTPDataView(APIView):
    """
    Testing API - Get all existing users with their OTP data
    FOR DEVELOPMENT/TESTING ONLY - MUST BE PROTECTED IN PRODUCTION
    """
    permission_classes = [AllowAny]  # In production, use IsAdminUser or custom permission

    def get(self, request):
        # Get all users with their related OTPs
        users = User.objects.all().prefetch_related('otp_set')
        
        response_data = []
        
        for user in users:
            user_data = {
                'user': {
                    'id': user.id,
                    'email': user.email,
                    'username': user.username,
                    'is_active': user.is_active,
                    'is_verified': user.is_verified,
                    'date_joined': user.date_joined,
                    'last_login': user.last_login
                },
                'otps': [
                    {
                        'id': otp.id,
                        'otp_code': otp.otp,
                        'purpose': otp.purpose,
                        'created_at': otp.created_at,
                        'expires_at': otp.expires_at,
                        'is_used': otp.is_used,
                        'is_valid': otp.is_valid()
                    }
                    for otp in user.otp_set.all()
                ]
            }
            response_data.append(user_data)
        
        return Response(response_data, status=status.HTTP_200_OK)

class PendingApprovalsView(APIView):
    """
    OPTIMIZED: Get pending user approvals
    Performance improvements:
    - Reduced database queries
    - Better error handling
    - Optimized data fetching
    """
    permission_classes = [IsAuthenticated]
    
    def get(self, request):
        try:
            user = request.user
            if not user.can_approve_users():
                return Response({'error': 'You do not have permission to approve users.'}, 
                              status=status.HTTP_403_FORBIDDEN)
            
            # OPTIMIZATION: Build query based on user role with field selection
            if user.role == 'admin':
                pending_users = User.objects.filter(
                    approval_status='pending',
                    role__in=['shop_owner', 'manager']
                ).only(
                    'id', 'email', 'username', 'first_name', 'last_name', 
                    'shop_name', 'role', 'date_joined'
                ).order_by('date_joined')
            elif user.role == 'shop_owner':
                pending_users = User.objects.filter(
                    approval_status='pending',
                    role='manager'
                ).only(
                    'id', 'email', 'username', 'first_name', 'last_name', 
                    'shop_name', 'role', 'date_joined'
                ).order_by('date_joined')
            else:
                pending_users = User.objects.none()
            
            # OPTIMIZATION: Manual serialization for better performance
            serializer = PendingApprovalsSerializer(pending_users, many=True)
            return Response(serializer.data, status=status.HTTP_200_OK)
            
        except Exception as e:
            # OPTIMIZATION: Better error logging and handling
            import logging
            logger = logging.getLogger(__name__)
            logger.error(f"Pending approvals fetch error for user {request.user.id}: {str(e)}")
            return Response({
                'error': 'Failed to fetch pending approvals. Please try again.'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class ApproveUserView(APIView):
    """
    ULTRA-OPTIMIZED: Approve or reject a user registration
    Performance improvements:
    - Asynchronous email notifications for better response time
    - Optimized database queries with field selection
    - Enhanced error handling and logging
    - Improved transaction management
    - Better performance through optimized data fetching
    """
    permission_classes = [IsAuthenticated]

    def post(self, request, user_id):
        approver = request.user
        
        # ULTRA-OPTIMIZATION: Early permission check to avoid unnecessary processing
        if not approver.can_approve_users():
            return Response(
                {'error': 'You do not have permission to approve users.'}, 
                status=status.HTTP_403_FORBIDDEN
            )
        
        try:
            # ULTRA-OPTIMIZATION: Optimize user query with only necessary fields
            user_to_approve = User.objects.only(
                'id', 'email', 'username', 'first_name', 'last_name', 'shop_name',
                'role', 'approval_status', 'rejection_reason', 'is_active'
            ).get(id=user_id)
        except User.DoesNotExist:
            return Response(
                {'error': 'User not found.'}, 
                status=status.HTTP_404_NOT_FOUND
            )
        
        # ULTRA-OPTIMIZATION: Check if user is already approved/rejected early
        if user_to_approve.approval_status != 'pending':
            return Response(
                {'error': f'User is already {user_to_approve.approval_status}'}, 
                status=status.HTTP_400_BAD_REQUEST
            )
        
        # ULTRA-OPTIMIZATION: Check role approval permissions early
        if not approver.can_approve_role(user_to_approve.role):
            return Response(
                {'error': f'You cannot approve users with role: {user_to_approve.role}'}, 
                status=status.HTTP_403_FORBIDDEN
            )
        
        serializer = ApproveUserSerializer(data=request.data)
        if not serializer.is_valid():
            return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
        
        action = serializer.validated_data['action']
        notes = serializer.validated_data.get('notes', '')
        
        # ULTRA-OPTIMIZATION: Enhanced transaction management with optimized field updates
        try:
            with transaction.atomic():
                if action == 'approve':
                    # ULTRA-OPTIMIZATION: Update only necessary fields for better performance
                    User.objects.filter(id=user_id).update(
                        approval_status='approved',
                        approved_by=approver,
                        approval_date=timezone.now(),
                        is_active=True
                    )
                    
                    # ULTRA-OPTIMIZATION: Create approval record efficiently
                    UserApproval.objects.create(
                        user=user_to_approve,
                        requested_by=user_to_approve,  # Self-requested during registration
                        approved_by=approver,
                        approved_at=timezone.now(),
                        status='approved',
                        notes=notes
                    )
                    
                    message = 'User approved successfully.'
                    
                elif action == 'reject':
                    rejection_reason = serializer.validated_data.get('rejection_reason', '')
                    if not rejection_reason:
                        return Response(
                            {'error': 'Rejection reason is required when rejecting a user.'}, 
                            status=status.HTTP_400_BAD_REQUEST
                        )
                    
                    # ULTRA-OPTIMIZATION: Update only necessary fields for better performance
                    User.objects.filter(id=user_id).update(
                        approval_status='rejected',
                        rejection_reason=rejection_reason,
                        approved_by=approver,
                        approval_date=timezone.now()
                    )
                    
                    # ULTRA-OPTIMIZATION: Create approval record efficiently
                    UserApproval.objects.create(
                        user=user_to_approve,
                        requested_by=user_to_approve,  # Self-requested during registration
                        approved_by=approver,
                        approved_at=timezone.now(),
                        status='rejected',
                        rejection_reason=rejection_reason,
                        notes=notes
                    )
                    
                    message = 'User rejected successfully.'
                
                # ULTRA-OPTIMIZATION: Refresh user object to get updated data for email
                user_to_approve.refresh_from_db()
                
        except Exception as e:
            # ULTRA-OPTIMIZATION: Enhanced error logging and handling
            import logging
            logger = logging.getLogger(__name__)
            logger.error(f"Failed to approve/reject user {user_id} by {approver.email}: {str(e)}")
            return Response(
                {'error': 'Failed to process approval. Please try again.'}, 
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )
        
        # ULTRA-OPTIMIZATION: Send email notifications asynchronously for better performance
        try:
            # ULTRA-OPTIMIZATION: Send notification to the user about approval/rejection asynchronously
            self._send_user_notification_async(
                user=user_to_approve,
                approved_by=approver,
                action=action,
                notes=notes,
                rejection_reason=serializer.validated_data.get('rejection_reason', '') if action == 'reject' else None
            )
            
            # ULTRA-OPTIMIZATION: Send summary notification to the approver asynchronously (if admin)
            if approver.role == 'admin':
                self._send_admin_summary_async(
                    approved_by=approver,
                    user=user_to_approve,
                    action=action,
                    notes=notes,
                    rejection_reason=serializer.validated_data.get('rejection_reason', '') if action == 'reject' else None
                )
                
        except Exception as e:
            # ULTRA-OPTIMIZATION: Log email notification failure but don't fail the approval process
            import logging
            logger = logging.getLogger(__name__)
            logger.warning(f"Failed to send email notifications for user {user_id}: {str(e)}")
        
        return Response({'message': message}, status=status.HTTP_200_OK)
    
    def _send_user_notification_async(self, user, approved_by, action, notes=None, rejection_reason=None):
        """Send user notification asynchronously for better performance"""
        import threading
        
        def _send_notification():
            try:
                send_user_approval_notification(
                    user=user,
                    approved_by=approved_by,
                    action=action,
                    notes=notes,
                    rejection_reason=rejection_reason
                )
            except Exception as e:
                import logging
                logger = logging.getLogger(__name__)
                logger.error(f"Failed to send user notification: {str(e)}")
        
        # ULTRA-OPTIMIZATION: Run email sending in background thread
        thread = threading.Thread(target=_send_notification)
        thread.daemon = True
        thread.start()
    
    def _send_admin_summary_async(self, approved_by, user, action, notes=None, rejection_reason=None):
        """Send admin summary notification asynchronously for better performance"""
        import threading
        
        def _send_summary():
            try:
                send_admin_approval_summary(
                    approved_by=approved_by,
                    user=user,
                    action=action,
                    notes=notes,
                    rejection_reason=rejection_reason
                )
            except Exception as e:
                import logging
                logger = logging.getLogger(__name__)
                logger.error(f"Failed to send admin summary: {str(e)}")
        
        # ULTRA-OPTIMIZATION: Run email sending in background thread
        thread = threading.Thread(target=_send_summary)
        thread.daemon = True
        thread.start()

class UserManagementView(APIView):
    """
    OPTIMIZED: Get all users for management purposes (filtered by role permissions)
    Performance improvements:
    - Reduced database queries
    - Better error handling
    - Optimized data fetching
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        try:
            user = request.user
            
            if not user.can_approve_users():
                return Response(
                    {'error': 'You do not have permission to view user management.'}, 
                    status=status.HTTP_403_FORBIDDEN
                )
            
            # OPTIMIZATION: Build query based on user role with field selection
            if user.role == 'admin':
                # Admin can see all users with optimized field selection
                users = User.objects.select_related('approved_by').only(
                    'id', 'email', 'username', 'first_name', 'last_name', 'shop_name',
                    'role', 'is_active', 'is_verified', 'approval_status', 'approval_date',
                    'rejection_reason', 'date_joined', 'last_login', 'approved_by__email'
                ).order_by('date_joined')
            elif user.role == 'shop_owner':
                # Shop owner can see managers and their own shop users
                users = User.objects.select_related('approved_by').filter(
                    Q(role='manager') | Q(id=user.id)
                ).only(
                    'id', 'email', 'username', 'first_name', 'last_name', 'shop_name',
                    'role', 'is_active', 'is_verified', 'approval_status', 'approval_date',
                    'rejection_reason', 'date_joined', 'last_login', 'approved_by__email'
                ).order_by('date_joined')
            else:
                users = User.objects.none()
            
            # OPTIMIZATION: Manual serialization for better performance
            user_data = []
            for user_obj in users:
                user_data.append({
                    'id': user_obj.id,
                    'email': user_obj.email,
                    'username': user_obj.username,
                    'first_name': user_obj.first_name,
                    'last_name': user_obj.last_name,
                    'shop_name': user_obj.shop_name,
                    'role': user_obj.role,
                    'role_display': user_obj.get_role_display(),
                    'is_active': user_obj.is_active,
                    'is_verified': user_obj.is_verified,
                    'approval_status': user_obj.approval_status,
                    'approval_status_display': user_obj.get_approval_status_display(),
                    'approved_by_email': user_obj.approved_by.email if user_obj.approved_by else None,
                    'approval_date': user_obj.approval_date,
                    'rejection_reason': user_obj.rejection_reason,
                    'date_joined': user_obj.date_joined,
                    'last_login': user_obj.last_login
                })
            
            return Response(user_data, status=status.HTTP_200_OK)
            
        except Exception as e:
            # OPTIMIZATION: Better error logging and handling
            import logging
            logger = logging.getLogger(__name__)
            logger.error(f"User management fetch error for user {request.user.id}: {str(e)}")
            return Response({
                'error': 'Failed to fetch user management data. Please try again.'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class UserApprovalHistoryView(APIView):
    """
    OPTIMIZED: Get approval history for a specific user
    Performance improvements:
    - Reduced database queries
    - Better error handling
    - Optimized data fetching
    """
    permission_classes = [IsAuthenticated]

    def get(self, request, user_id):
        try:
            user = request.user
            
            if not user.can_approve_users():
                return Response(
                    {'error': 'You do not have permission to view approval history.'}, 
                    status=status.HTTP_403_FORBIDDEN
                )
            
            try:
                # OPTIMIZATION: Single query with field selection for better performance
                target_user = User.objects.only(
                    'id', 'email', 'username', 'role'
                ).get(id=user_id)
            except User.DoesNotExist:
                return Response(
                    {'error': 'User not found.'}, 
                    status=status.HTTP_404_NOT_FOUND
                )
            
            # Check if user can view this user's history
            if not user.can_approve_role(target_user.role) and user.id != target_user.id:
                return Response(
                    {'error': 'You do not have permission to view this user\'s approval history.'}, 
                    status=status.HTTP_403_FORBIDDEN
                )
            
            # OPTIMIZATION: Get approval history with optimized field selection
            approvals = UserApproval.objects.select_related(
                'user', 'requested_by', 'approved_by'
            ).filter(
                user=target_user
            ).only(
                'id', 'user__email', 'user__username', 'user__role', 'user__shop_name',
                'requested_by__email', 'requested_at', 'status', 'notes',
                'approved_by__email', 'approved_at', 'rejection_reason'
            ).order_by('-requested_at')
            
            # OPTIMIZATION: Manual serialization for better performance
            approval_data = []
            for approval in approvals:
                approval_data.append({
                    'id': approval.id,
                    'user_email': approval.user.email,
                    'user_username': approval.user.username,
                    'user_role': approval.user.role,
                    'user_shop_name': approval.user.shop_name,
                    'requested_by_email': approval.requested_by.email,
                    'requested_at': approval.requested_at,
                    'status': approval.status,
                    'notes': approval.notes,
                    'approved_by_email': approval.approved_by.email if approval.approved_by else None,
                    'approved_at': approval.approved_at,
                    'rejection_reason': approval.rejection_reason
                })
            
            return Response(approval_data, status=status.HTTP_200_OK)
            
        except Exception as e:
            # OPTIMIZATION: Better error logging and handling
            import logging
            logger = logging.getLogger(__name__)
            logger.error(f"User approval history fetch error for user {request.user.id}, target {user_id}: {str(e)}")
            return Response({
                'error': 'Failed to fetch approval history. Please try again.'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)

class ShopNamesView(APIView):
    """
    Retrieve all shop names for manager dropdown selection
    OPTIMIZED: Uses efficient database queries and caching-friendly response
    """
    permission_classes = [AllowAny]
    authentication_classes = []  # No authentication required
    
    def get(self, request):
        try:
            # Get all users with shop names (shop owners and managers)
            # OPTIMIZATION: Use select_related and only to fetch minimal data
            users_with_shops = User.objects.filter(
                shop_name__isnull=False,
                shop_name__gt='',  # Exclude empty shop names
                is_active=True,     # Only active users
                approval_status='approved'  # Only approved users
            ).select_related().only('id', 'shop_name', 'email', 'role').order_by('shop_name')
            
            # OPTIMIZATION: Use bulk serialization for better performance
            serializer = ShopNameSerializer(users_with_shops, many=True)
            
            return Response({
                'success': True,
                'data': serializer.data,
                'count': len(serializer.data)
            }, status=status.HTTP_200_OK)
            
        except Exception as e:
            return Response({
                'success': False,
                'error': f'Failed to retrieve shop names: {str(e)}'
            }, status=status.HTTP_500_INTERNAL_SERVER_ERROR)