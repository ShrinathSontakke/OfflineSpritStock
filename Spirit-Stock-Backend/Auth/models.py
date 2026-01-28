import random
from django.utils import timezone
from datetime import timedelta
from django.db import models
from django.contrib.auth.models import AbstractUser, BaseUserManager, Group, Permission
from django.utils.translation import gettext_lazy as _
from django.conf import settings

class UserManager(BaseUserManager):
    def create_user(self, email, username, password=None, **extra_fields):
        if not email:
            raise ValueError('The Email must be set')
        email = self.normalize_email(email).lower()
        user = self.model(email=email, username=username, **extra_fields)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_superuser(self, email, username, password, **extra_fields):
        extra_fields.setdefault('is_staff', True)
        extra_fields.setdefault('is_superuser', True)
        extra_fields.setdefault('is_active', True)
        extra_fields.setdefault('role', 'admin')
        extra_fields.setdefault('is_verified', True)
        
        if extra_fields.get('is_staff') is not True:
            raise ValueError('Superuser must have is_staff=True.')
        if extra_fields.get('is_superuser') is not True:
            raise ValueError('Superuser must have is_superuser=True.')
            
        return self.create_user(email, username, password, **extra_fields)

class User(AbstractUser):
    ROLE_CHOICES = [
        ('admin', 'Admin'),
        ('shop_owner', 'Shop Owner'),
        ('manager', 'Manager'),
    ]
    
    email = models.EmailField(_('email address'), unique=True)
    username = models.CharField(max_length=150, unique=True)
    shop_name = models.CharField(max_length=255, blank=True, null=True)
    is_verified = models.BooleanField(default=False)
    is_active = models.BooleanField(default=False)
    role = models.CharField(max_length=20, choices=ROLE_CHOICES, default='manager')
    approved_by = models.ForeignKey(
        'self', 
        on_delete=models.SET_NULL, 
        null=True, 
        blank=True, 
        related_name='approved_users'
    )
    approval_date = models.DateTimeField(null=True, blank=True)
    approval_status = models.CharField(
        max_length=20,
        choices=[
            ('pending', 'Pending'),
            ('approved', 'Approved'),
            ('rejected', 'Rejected')
        ],
        default='pending'
    )
    rejection_reason = models.TextField(blank=True, null=True)
    
    # Fix for groups and permissions conflict
    groups = models.ManyToManyField(
        Group,
        verbose_name=_('groups'),
        blank=True,
        help_text=_('The groups this user belongs to.'),
        related_name="custom_user_set",
        related_query_name="user",
    )
    user_permissions = models.ManyToManyField(
        Permission,
        verbose_name=_('user permissions'),
        blank=True,
        help_text=_('Specific permissions for this user.'),
        related_name="custom_user_set",
        related_query_name="user",
    )
    
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username']
    
    objects = UserManager()
    
    def __str__(self):
        return self.email
    
    def can_approve_users(self):
        """Check if user can approve other users based on role hierarchy"""
        return self.role in ['admin', 'shop_owner']
    
    def can_approve_role(self, target_role):
        """Check if user can approve a specific role"""
        if self.role == 'admin':
            return target_role in ['shop_owner', 'manager']
        elif self.role == 'shop_owner':
            return target_role == 'manager'
        return False
    
    def get_approval_required_role(self):
        """Get the role that needs to approve this user"""
        if self.role == 'shop_owner':
            return 'admin'
        elif self.role == 'manager':
            return 'shop_owner'
        return None

    class Meta:
        verbose_name = _('user')
        verbose_name_plural = _('users')
        # ULTRA-OPTIMIZATION: Enhanced database indexes for better login performance
        indexes = [
            models.Index(fields=['email']),
            models.Index(fields=['username']),
            models.Index(fields=['role']),
            models.Index(fields=['approval_status']),
            models.Index(fields=['is_active', 'is_verified']),
            models.Index(fields=['role', 'approval_status']),
            # ULTRA-OPTIMIZATION: Add composite indexes for common login queries
            models.Index(fields=['email', 'is_active']),
            models.Index(fields=['email', 'is_verified']),
            models.Index(fields=['email', 'approval_status']),
            # ULTRA-OPTIMIZATION: Add index for login performance
            models.Index(fields=['email', 'is_active', 'is_verified', 'approval_status']),
            # ULTRA-OPTIMIZATION: Add indexes for approval-related queries
            models.Index(fields=['approval_status', 'role']),
            models.Index(fields=['approval_status', 'date_joined']),
            models.Index(fields=['role', 'approval_status', 'date_joined']),
            models.Index(fields=['approved_by']),
        ]

class UserApproval(models.Model):
    """Model to track user approval requests and history"""
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name='approval_requests')
    requested_by = models.ForeignKey(User, on_delete=models.CASCADE, related_name='approval_requests_made')
    requested_at = models.DateTimeField(auto_now_add=True)
    approved_by = models.ForeignKey(
        User, 
        on_delete=models.SET_NULL, 
        null=True, 
        blank=True, 
        related_name='approvals_given'
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(
        max_length=20,
        choices=[
            ('pending', 'Pending'),
            ('approved', 'Approved'),
            ('rejected', 'Rejected')
        ],
        default='pending'
    )
    rejection_reason = models.TextField(blank=True, null=True)
    notes = models.TextField(blank=True, null=True)
    
    class Meta:
        verbose_name = _('user approval')
        verbose_name_plural = _('user approvals')
        ordering = ['-requested_at']
        # ULTRA-OPTIMIZATION: Enhanced database indexes for better approval performance
        indexes = [
            models.Index(fields=['user']),
            models.Index(fields=['status']),
            models.Index(fields=['requested_at']),
            models.Index(fields=['approved_at']),
            models.Index(fields=['approved_by']),
            # ULTRA-OPTIMIZATION: Add composite indexes for common approval queries
            models.Index(fields=['user', 'status']),
            models.Index(fields=['status', 'requested_at']),
            models.Index(fields=['approved_by', 'approved_at']),
            models.Index(fields=['user', 'status', 'requested_at']),
        ]
    
    def __str__(self):
        return f"{self.user.email} - {self.status}"

class PasswordResetToken(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    token = models.CharField(max_length=255, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    
    def is_expired(self):
        return timezone.now() > self.expires_at

    class Meta:
        verbose_name = _('password reset token')
        verbose_name_plural = _('password reset tokens')

class OTP(models.Model):
    PURPOSE_CHOICES = [
        ('register', 'Registration'),
        ('login', 'Login'),
        ('reset', 'Password Reset')
    ]
    
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    otp = models.CharField(max_length=6)
    purpose = models.CharField(max_length=20, choices=PURPOSE_CHOICES)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    is_used = models.BooleanField(default=False)

    def save(self, *args, **kwargs):
        if not self.pk and not self.otp:
            self.otp = str(random.randint(100000, 999999))
        if not self.expires_at:
            self.expires_at = timezone.now() + timedelta(minutes=getattr(settings, 'OTP_EXPIRE_MINUTES', 5))
        super().save(*args, **kwargs)

    def is_valid(self):
        return not self.is_used and timezone.now() < self.expires_at

    class Meta:
        verbose_name = _('OTP')
        verbose_name_plural = _('OTPs')
        constraints = [
            models.UniqueConstraint(fields=['user', 'purpose'], name='unique_otp_per_purpose')
        ]
        # ULTRA-OPTIMIZATION: Enhanced database indexes for better login performance
        indexes = [
            models.Index(fields=['user', 'purpose', 'is_used']),
            models.Index(fields=['user', 'purpose']),
            models.Index(fields=['expires_at']),
            # ULTRA-OPTIMIZATION: Add composite indexes for common OTP validation queries
            models.Index(fields=['user', 'purpose', 'otp', 'is_used']),
            models.Index(fields=['user', 'purpose', 'is_used', 'expires_at']),
            # ULTRA-OPTIMIZATION: Add index for login OTP performance
            models.Index(fields=['user', 'purpose', 'otp', 'is_used', 'expires_at']),
        ]