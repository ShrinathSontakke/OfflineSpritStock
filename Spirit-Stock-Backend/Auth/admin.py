from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from django.utils.html import format_html
from .models import User, PasswordResetToken, OTP, UserApproval

@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ('email', 'username', 'first_name', 'last_name', 'shop_name', 'role', 
                   'is_active', 'is_verified', 'approval_status', 'approved_by', 'date_joined')
    list_filter = ('role', 'is_active', 'is_verified', 'approval_status', 'date_joined')
    search_fields = ('email', 'username', 'first_name', 'last_name', 'shop_name')
    ordering = ('-date_joined',)
    
    fieldsets = BaseUserAdmin.fieldsets + (
        ('Shop Information', {'fields': ('shop_name',)}),
        ('Role & Approval', {'fields': ('role', 'approval_status', 'approved_by', 'approval_date', 'rejection_reason')}),
        ('Verification', {'fields': ('is_verified',)}),
    )
    
    readonly_fields = ('date_joined', 'last_login', 'approval_date')
    
    def get_queryset(self, request):
        return super().get_queryset(request).select_related('approved_by')
    
    def approval_status_colored(self, obj):
        """Display approval status with colors"""
        colors = {
            'pending': 'orange',
            'approved': 'green',
            'rejected': 'red'
        }
        color = colors.get(obj.approval_status, 'black')
        return format_html(
            '<span style="color: {}; font-weight: bold;">{}</span>',
            color,
            obj.get_approval_status_display()
        )
    approval_status_colored.short_description = 'Approval Status'
    
    def can_approve(self, obj):
        """Show if user can approve other users"""
        return obj.can_approve_users()
    can_approve.boolean = True
    can_approve.short_description = 'Can Approve Users'

@admin.register(UserApproval)
class UserApprovalAdmin(admin.ModelAdmin):
    list_display = ('user', 'user_role', 'status', 'requested_by', 'requested_at', 
                   'approved_by', 'approved_at')
    list_filter = ('status', 'user__role', 'requested_at')
    search_fields = ('user__email', 'user__username', 'requested_by__email')
    ordering = ('-requested_at',)
    readonly_fields = ('requested_at', 'approved_at')
    
    fieldsets = (
        ('User Information', {
            'fields': ('user', 'user_role', 'status')
        }),
        ('Approval Details', {
            'fields': ('requested_by', 'requested_at', 'approved_by', 'approved_at')
        }),
        ('Notes', {
            'fields': ('rejection_reason', 'notes')
        }),
    )
    
    def user_role(self, obj):
        return obj.user.role
    user_role.short_description = 'User Role'
    
    def get_queryset(self, request):
        return super().get_queryset(request).select_related('user', 'requested_by', 'approved_by')

@admin.register(OTP)
class OTPAdmin(admin.ModelAdmin):
    list_display = ('user', 'otp', 'purpose', 'created_at', 'expires_at', 'is_used', 'is_valid')
    list_filter = ('purpose', 'is_used', 'created_at')
    search_fields = ('user__email', 'user__username')
    ordering = ('-created_at',)
    readonly_fields = ('created_at', 'expires_at')
    
    def is_valid(self, obj):
        return obj.is_valid()
    is_valid.boolean = True
    is_valid.short_description = 'Is Valid'

@admin.register(PasswordResetToken)
class PasswordResetTokenAdmin(admin.ModelAdmin):
    list_display = ('user', 'token', 'created_at', 'expires_at', 'is_expired')
    list_filter = ('created_at',)
    search_fields = ('user__email', 'user__username')
    ordering = ('-created_at',)
    readonly_fields = ('created_at', 'expires_at')
    
    def is_expired(self, obj):
        return obj.is_expired()
    is_expired.boolean = True
    is_expired.short_description = 'Is Expired'
