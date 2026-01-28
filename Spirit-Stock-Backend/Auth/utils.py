from django.core.mail import EmailMultiAlternatives
from django.template.loader import render_to_string
from django.conf import settings
from django.core.exceptions import ObjectDoesNotExist
from django.db import transaction
from .models import OTP, User
import threading
import logging

logger = logging.getLogger(__name__)

def send_otp_email_async(user_email, purpose):
    """
    Asynchronously sends an OTP email to avoid blocking the registration response
    """
    def _send_email():
        try:
            send_otp_email(user_email, purpose)
        except Exception as e:
            logger.error(f"Failed to send OTP email to {user_email}: {str(e)}")
    
    # Start email sending in background thread
    thread = threading.Thread(target=_send_email)
    thread.daemon = True
    thread.start()

def send_otp_email(user_email, purpose):
    """
    Sends an OTP email to the user with both HTML and plain-text content.
    OPTIMIZED: Uses transaction.atomic for OTP creation and deletion

    Args:
        user_email (str): Email address of the user
        purpose (str): Purpose of OTP (register/login/reset)

    Returns:
        OTP instance if email sent successfully

    Raises:
        ValueError: If the user doesn't exist
        Exception: For any other issues in sending email
    """
    try:
        user = User.objects.get(email=user_email)

        # OPTIMIZATION: Use transaction.atomic for OTP operations
        with transaction.atomic():
            # Delete previous OTPs for the same purpose
            OTP.objects.filter(user=user, purpose=purpose).delete()

            # Generate new OTP
            otp = OTP.objects.create(user=user, purpose=purpose)
            otp_code = otp.otp
            otp_expire_minutes = getattr(settings, 'OTP_EXPIRE_MINUTES', 5)

        # Email content - OPTIMIZATION: Simplified template rendering
        subject = f"Your {purpose.capitalize()} OTP Code"
        from_email = settings.DEFAULT_FROM_EMAIL
        to_email = [user.email]

        # Plain text version (fallback) - OPTIMIZATION: No template rendering needed
        text_content = (
            f"Your verification code is: {otp_code}\n"
            f"This code is valid for {otp_expire_minutes} minutes.\n"
            f"If you didn't request this, please ignore this email."
        )

        # OPTIMIZATION: Try to render HTML template, fallback to simple HTML if template fails
        try:
            html_content = render_to_string("otp_template.html", {
                "otp_code": otp_code,
                "otp_expire_minutes": otp_expire_minutes,
            })
        except Exception as template_error:
            logger.warning(f"Template rendering failed for {user_email}, using fallback HTML: {template_error}")
            # Fallback HTML content
            html_content = f"""
            <html>
                <body>
                    <h2>Your Verification Code</h2>
                    <p>Your verification code is: <strong>{otp_code}</strong></p>
                    <p>This code is valid for {otp_expire_minutes} minutes.</p>
                    <p>If you didn't request this, please ignore this email.</p>
                </body>
            </html>
            """

        # Create and send email
        msg = EmailMultiAlternatives(subject, text_content, from_email, to_email)
        msg.attach_alternative(html_content, "text/html")
        msg.send()

        return otp

    except ObjectDoesNotExist:
        raise ValueError(f"User with email {user_email} does not exist")
    except Exception as e:
        logger.error(f"Failed to send OTP to {user_email}: {str(e)}")
        raise Exception(f"Failed to send OTP: {str(e)}")


def send_admin_notification_new_registration_async(user):
    """
    Asynchronously send notification to admin when a shop owner or manager registers
    """
    def _send_notification():
        try:
            send_admin_notification_new_registration(user)
        except Exception as e:
            logger.error(f"Failed to send admin notification for {user.email}: {str(e)}")
    
    thread = threading.Thread(target=_send_notification)
    thread.daemon = True
    thread.start()

def send_shop_owner_notification_new_manager_async(user):
    """
    Asynchronously send notification to shop owners about new manager registration
    """
    def _send_notification():
        try:
            send_shop_owner_notification_new_manager(user)
        except Exception as e:
            logger.error(f"Failed to send shop owner notification for {user.email}: {str(e)}")
    
    thread = threading.Thread(target=_send_notification)
    thread.daemon = True
    thread.start()

def send_admin_notification_new_registration(user):
    """
    Send notification to admin when a shop owner or manager registers and verifies their account.
    
    Args:
        user: User instance that just registered and verified
    """
    try:
        # Find admin users to notify
        admin_users = User.objects.filter(role='admin', is_active=True)
        
        if not admin_users.exists():
            return  # No admins to notify
        
        subject = f"New {user.get_role_display()} Registration Requires Approval"
        from_email = settings.DEFAULT_FROM_EMAIL
        
        # Plain text content
        text_content = (
            f"A new {user.get_role_display()} has registered and verified their account.\n\n"
            f"User Details:\n"
            f"Name: {user.get_full_name()}\n"
            f"Email: {user.email}\n"
            f"Username: {user.username}\n"
            f"Shop Name: {user.shop_name}\n"
            f"Role: {user.get_role_display()}\n"
            f"Registration Date: {user.date_joined.strftime('%Y-%m-%d %H:%M:%S')}\n\n"
            f"Please review and approve/reject this registration at your earliest convenience.\n\n"
            f"Login to the admin panel to manage this request."
        )
        
        # HTML content
        html_content = render_to_string("admin_notification_new_registration.html", {
            "user": user,
            "admin_panel_url": f"{getattr(settings, 'FRONTEND_URL', 'http://localhost:3000')}/admin/approvals"
        })
        
        # Send to all admin users
        for admin in admin_users:
            msg = EmailMultiAlternatives(subject, text_content, from_email, [admin.email])
            msg.attach_alternative(html_content, "text/html")
            msg.send()
            
    except Exception as e:
        logger.error(f"Failed to send admin notification for new registration: {str(e)}")
        raise


def send_shop_owner_notification_new_manager(user):
    """
    Send notification to shop owners when a manager registers and verifies their account.
    
    Args:
        user: User instance that just registered and verified (manager)
    """
    try:
        # Find shop owners in the same shop to notify
        shop_owners = User.objects.filter(
            role='shop_owner', 
            shop_name=user.shop_name.strip() if user.shop_name else '', 
            is_active=True,
            approval_status='approved'
        )
        
        if not shop_owners.exists():
            # Log this case for monitoring - manager registered for non-existent shop
            logger.warning(f"Manager {user.email} registered for shop '{user.shop_name}' but no approved shop owner found")
            return  # No shop owners to notify
        
        subject = f"New Manager Registration Requires Approval - {user.shop_name}"
        from_email = settings.DEFAULT_FROM_EMAIL
        
        # Plain text content
        text_content = (
            f"A new Manager has registered and verified their account for your shop.\n\n"
            f"Manager Details:\n"
            f"Name: {user.get_full_name()}\n"
            f"Email: {user.email}\n"
            f"Username: {user.username}\n"
            f"Shop Name: {user.shop_name}\n"
            f"Registration Date: {user.date_joined.strftime('%Y-%m-%d %H:%M:%S')}\n\n"
            f"Please review and approve/reject this registration at your earliest convenience.\n\n"
            f"Login to your dashboard to manage this request."
        )
        
        # HTML content
        html_content = render_to_string("shop_owner_notification_new_manager.html", {
            "user": user,
            "dashboard_url": f"{getattr(settings, 'FRONTEND_URL', 'http://localhost:3000')}/dashboard/approvals"
        })
        
        # Send to all shop owners in the same shop
        for shop_owner in shop_owners:
            msg = EmailMultiAlternatives(subject, text_content, from_email, [shop_owner.email])
            msg.attach_alternative(html_content, "text/html")
            msg.send()
            
        # Log successful notification
        logger.info(f"Sent manager registration notification to {shop_owners.count()} shop owner(s) for shop '{user.shop_name}'")
            
    except Exception as e:
        logger.error(f"Failed to send shop owner notification for new manager {user.email}: {str(e)}")
        raise


def send_user_approval_notification(user, approved_by, action, notes=None, rejection_reason=None):
    """
    ULTRA-OPTIMIZED: Send notification to user when their registration is approved or rejected.
    Performance improvements:
    - Optimized template rendering with fallback handling
    - Better error handling and logging
    - Improved email content generation
    """
    try:
        if action == 'approve':
            subject = f"Account Approved - Welcome to {getattr(settings, 'SITE_NAME', 'Our Platform')}"
            
            # ULTRA-OPTIMIZATION: Generate plain text content efficiently
            text_content = (
                f"Congratulations! Your account has been approved.\n\n"
                f"Account Details:\n"
                f"Name: {user.get_full_name() or f'{user.first_name} {user.last_name}'.strip()}\n"
                f"Email: {user.email}\n"
                f"Role: {dict(User.ROLE_CHOICES).get(user.role, user.role)}\n"
                f"Shop Name: {user.shop_name or 'N/A'}\n"
                f"Approved By: {approved_by.get_full_name() or f'{approved_by.first_name} {approved_by.last_name}'.strip()} ({approved_by.email})\n"
                f"Approval Date: {user.approval_date.strftime('%Y-%m-%d %H:%M:%S') if user.approval_date else 'N/A'}\n\n"
            )
            
            if notes:
                text_content += f"Notes: {notes}\n\n"
            
            text_content += (
                f"Your account is now active and you can log in to access your dashboard.\n\n"
                f"Welcome aboard!"
            )
            
            # ULTRA-OPTIMIZATION: Optimize HTML content rendering with fallback
            try:
                html_content = render_to_string("user_approval_notification.html", {
                    "user": user,
                    "approved_by": approved_by,
                    "action": action,
                    "notes": notes,
                    "login_url": f"{getattr(settings, 'FRONTEND_URL', 'http://localhost:3000')}/login"
                })
            except Exception as template_error:
                # ULTRA-OPTIMIZATION: Fallback to simple HTML if template fails
                import logging
                logger = logging.getLogger(__name__)
                logger.warning(f"Template rendering failed for user approval notification: {str(template_error)}")
                html_content = f"<html><body><h2>Account Approved</h2><p>{text_content.replace(chr(10), '<br>')}</p></body></html>"
            
        else:  # reject
            subject = f"Account Registration Update - {getattr(settings, 'SITE_NAME', 'Our Platform')}"
            
            # ULTRA-OPTIMIZATION: Generate plain text content efficiently
            text_content = (
                f"We regret to inform you that your account registration has not been approved.\n\n"
                f"Account Details:\n"
                f"Name: {user.get_full_name() or f'{user.first_name} {user.last_name}'.strip()}\n"
                f"Email: {user.email}\n"
                f"Role: {dict(User.ROLE_CHOICES).get(user.role, user.role)}\n"
                f"Shop Name: {user.shop_name or 'N/A'}\n"
                f"Reviewed By: {approved_by.get_full_name() or f'{approved_by.first_name} {approved_by.last_name}'.strip()} ({approved_by.email})\n"
                f"Review Date: {user.approval_date.strftime('%Y-%m-%d %H:%M:%S') if user.approval_date else 'N/A'}\n\n"
            )
            
            if rejection_reason:
                text_content += f"Reason: {rejection_reason}\n\n"
            
            if notes:
                text_content += f"Additional Notes: {notes}\n\n"
            
            text_content += (
                f"If you believe this decision was made in error or if you have additional information to provide, "
                f"please contact our support team.\n\n"
                f"Thank you for your interest in our platform."
            )
            
            # ULTRA-OPTIMIZATION: Optimize HTML content rendering with fallback
            try:
                html_content = render_to_string("user_rejection_notification.html", {
                    "user": user,
                    "approved_by": approved_by,
                    "action": action,
                    "rejection_reason": rejection_reason,
                    "notes": notes,
                    "support_email": getattr(settings, 'SUPPORT_EMAIL', 'support@example.com')
                })
            except Exception as template_error:
                # ULTRA-OPTIMIZATION: Fallback to simple HTML if template fails
                import logging
                logger = logging.getLogger(__name__)
                logger.warning(f"Template rendering failed for user rejection notification: {str(template_error)}")
                html_content = f"<html><body><h2>Account Registration Update</h2><p>{text_content.replace(chr(10), '<br>')}</p></body></html>"
        
        from_email = settings.DEFAULT_FROM_EMAIL
        to_email = [user.email]
        
        # ULTRA-OPTIMIZATION: Create and send email efficiently
        msg = EmailMultiAlternatives(subject, text_content, from_email, to_email)
        msg.attach_alternative(html_content, "text/html")
        msg.send()
        
    except Exception as e:
        # ULTRA-OPTIMIZATION: Enhanced error logging
        import logging
        logger = logging.getLogger(__name__)
        logger.error(f"Failed to send user approval notification to {user.email}: {str(e)}")
        raise


def send_admin_approval_summary(approved_by, user, action, notes=None, rejection_reason=None):
    """
    ULTRA-OPTIMIZED: Send summary notification to admin when they approve/reject a user.
    Performance improvements:
    - Optimized template rendering with fallback handling
    - Better error handling and logging
    - Improved email content generation
    """
    try:
        if approved_by.role != 'admin':
            return  # Only send to admins
        
        subject = f"User Approval Action Summary - {action.title()}"
        from_email = settings.DEFAULT_FROM_EMAIL
        to_email = [approved_by.email]
        
        # ULTRA-OPTIMIZATION: Generate plain text content efficiently
        text_content = (
            f"You have {action}d a user registration.\n\n"
            f"User Details:\n"
            f"Name: {user.get_full_name() or f'{user.first_name} {user.last_name}'.strip()}\n"
            f"Email: {user.email}\n"
            f"Role: {dict(User.ROLE_CHOICES).get(user.role, user.role)}\n"
            f"Shop Name: {user.shop_name or 'N/A'}\n"
            f"Action: {action.title()}\n"
            f"Date: {user.approval_date.strftime('%Y-%m-%d %H:%M:%S') if user.approval_date else 'N/A'}\n\n"
        )
        
        if action == 'reject' and rejection_reason:
            text_content += f"Rejection Reason: {rejection_reason}\n\n"
        
        if notes:
            text_content += f"Notes: {notes}\n\n"
        
        text_content += "This action has been recorded in the system."
        
        # ULTRA-OPTIMIZATION: Optimize HTML content rendering with fallback
        try:
            html_content = render_to_string("admin_approval_summary.html", {
                "approved_by": approved_by,
                "user": user,
                "action": action,
                "notes": notes,
                "rejection_reason": rejection_reason
            })
        except Exception as template_error:
            # ULTRA-OPTIMIZATION: Fallback to simple HTML if template fails
            import logging
            logger = logging.getLogger(__name__)
            logger.warning(f"Template rendering failed for admin approval summary: {str(template_error)}")
            html_content = f"<html><body><h2>User Approval Action Summary</h2><p>{text_content.replace(chr(10), '<br>')}</p></body></html>"
        
        # ULTRA-OPTIMIZATION: Create and send email efficiently
        msg = EmailMultiAlternatives(subject, text_content, from_email, to_email)
        msg.attach_alternative(html_content, "text/html")
        msg.send()
        
    except Exception as e:
        # ULTRA-OPTIMIZATION: Enhanced error logging
        import logging
        logger = logging.getLogger(__name__)
        logger.error(f"Failed to send admin approval summary to {approved_by.email}: {str(e)}")
        raise
