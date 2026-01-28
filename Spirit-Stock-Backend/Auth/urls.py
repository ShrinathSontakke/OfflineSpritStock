from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    UserRegistrationView,
    VerifyRegistrationView,
    UserLoginView,
    UserLogoutView,
    PasswordResetRequestView,
    PasswordResetConfirmView,
    UserProfileView,
    ResendOTPView,
    DeleteUserView,
    AdminDeleteUserView,
    TestUserOTPDataView,
    PendingApprovalsView,
    ApproveUserView,
    UserManagementView,
    UserApprovalHistoryView,
    ShopNamesView
)

urlpatterns = [
    # Registration endpoints
    path('register/', UserRegistrationView.as_view(), name='user-register'),
    path('register/verify/', VerifyRegistrationView.as_view(), name='verify-registration'),
    
    # Authentication endpoints
    path('login/', UserLoginView.as_view(), name='user-login'),
    path('token/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('logout/', UserLogoutView.as_view(), name='user-logout'),
    
    # Password reset endpoints
    path('password/reset/', PasswordResetRequestView.as_view(), name='password-reset-request'),
    path('password/reset/confirm/', PasswordResetConfirmView.as_view(), name='password-reset-confirm'),
    
    # User profile endpoint
    path('profile/', UserProfileView.as_view(), name='user-profile'),
    # New endpoints
    path('otp/resend/', ResendOTPView.as_view(), name='resend-otp'),
    path('user/delete/', DeleteUserView.as_view(), name='delete-user'),
    path('admin/user/<int:user_id>/delete/', AdminDeleteUserView.as_view(), name='admin-delete-user'),

    # User approval system endpoints
    path('approvals/pending/', PendingApprovalsView.as_view(), name='pending-approvals'),
    path('approvals/<int:user_id>/', ApproveUserView.as_view(), name='approve-user'),
    path('users/', UserManagementView.as_view(), name='user-management'),
    path('users/<int:user_id>/approval-history/', UserApprovalHistoryView.as_view(), name='user-approval-history'),

    # Testing endpoint
    path('test/user-otp-data/', TestUserOTPDataView.as_view(), name='test-user-otp-data'),
    
    # Shop names endpoint for manager dropdown
    path('shop-names/', ShopNamesView.as_view(), name='shop-names'),
]