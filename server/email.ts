import nodemailer from "nodemailer";

// Function to create transporter with current credentials
function createTransporter() {
  const smtpUser = process.env.SMTP_USER || "ghalepaat@gmail.com";
  const smtpPassword = process.env.SMTP_PASSWORD;
  
  const smtpConfig = {
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: parseInt(process.env.SMTP_PORT || "587"),
    secure: process.env.SMTP_SECURE === "true", // true for 465, false for other ports
    auth: {
      user: smtpUser,
      pass: smtpPassword,
    },
  };

  return nodemailer.createTransport(smtpConfig);
}

export interface AdminWelcomeEmailData {
  adminName: string;
  cafeName: string;
  cafeAddress: string;
  phoneNumber?: string;
  adminEmail: string;
  temporaryPassword: string;
  dashboardUrl: string;
}

export async function sendAdminWelcomeEmail(data: AdminWelcomeEmailData): Promise<void> {
  const { adminName, cafeName, cafeAddress, phoneNumber, adminEmail, temporaryPassword, dashboardUrl } = data;

  const emailSubject = "Your Cafe Admin Account Has Been Created";

  const emailBody = `
Dear ${adminName},

Your cafe has been successfully registered on our platform. Below are the details of your admin account, which you can use to access and manage your cafe dashboard.

Cafe Details
Cafe Name: ${cafeName}
Address: ${cafeAddress}
${phoneNumber ? `Registered Contact: ${phoneNumber}` : ''}

Admin Login Credentials
Dashboard URL: ${dashboardUrl}
Admin Email: ${adminEmail}
Temporary Password: ${temporaryPassword}

For security reasons, please log in and change your password immediately after your first login.

If you did not request this account or notice any incorrect information, please contact our support team right away.

We're excited to have your cafe onboard and look forward to supporting your operations.

Best regards,
SURU cafe management system
ghalepaat@gmail.com
  `.trim();

  const mailOptions = {
    from: `"SURU cafe management system" <${process.env.SMTP_USER || "ghalepaat@gmail.com"}>`,
    replyTo: "ghalepaat@gmail.com",
    to: adminEmail,
    subject: emailSubject,
    text: emailBody,
    html: `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <style>
            body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
            .container { max-width: 600px; margin: 0 auto; padding: 20px; }
            .header { background-color: #8B4513; color: white; padding: 20px; text-align: center; border-radius: 5px 5px 0 0; }
            .content { background-color: #f9f9f9; padding: 30px; border-radius: 0 0 5px 5px; }
            .section { margin-bottom: 25px; }
            .section-title { font-weight: bold; color: #8B4513; margin-bottom: 10px; font-size: 16px; }
            .detail-row { margin: 8px 0; }
            .label { font-weight: bold; display: inline-block; min-width: 150px; }
            .credentials-box { background-color: #fff; border: 2px solid #8B4513; border-radius: 5px; padding: 15px; margin: 15px 0; }
            .password { font-family: monospace; font-size: 14px; background-color: #f0f0f0; padding: 5px 10px; border-radius: 3px; }
            .warning { background-color: #fff3cd; border-left: 4px solid #ffc107; padding: 10px; margin: 15px 0; }
            .footer { text-align: center; margin-top: 30px; color: #666; font-size: 12px; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>SURU cafe management system</h1>
            </div>
            <div class="content">
              <p>Dear ${adminName},</p>
              
              <p>Your cafe has been successfully registered on our platform. Below are the details of your admin account, which you can use to access and manage your cafe dashboard.</p>
              
              <div class="section">
                <div class="section-title">Cafe Details</div>
                <div class="detail-row"><span class="label">Cafe Name:</span> ${cafeName}</div>
                <div class="detail-row"><span class="label">Address:</span> ${cafeAddress}</div>
                ${phoneNumber ? `<div class="detail-row"><span class="label">Registered Contact:</span> ${phoneNumber}</div>` : ''}
              </div>
              
              <div class="section">
                <div class="section-title">Admin Login Credentials</div>
                <div class="credentials-box">
                  <div class="detail-row"><span class="label">Dashboard URL:</span> <a href="${dashboardUrl}">${dashboardUrl}</a></div>
                  <div class="detail-row"><span class="label">Admin Email:</span> ${adminEmail}</div>
                  <div class="detail-row"><span class="label">Temporary Password:</span> <span class="password">${temporaryPassword}</span></div>
                </div>
              </div>
              
              <div class="warning">
                <strong>⚠️ Security Notice:</strong> For security reasons, please log in and change your password immediately after your first login.
              </div>
              
              <p>If you did not request this account or notice any incorrect information, please contact our support team right away.</p>
              
              <p>We're excited to have your cafe onboard and look forward to supporting your operations.</p>
              
              <p>Best regards,<br>SURU cafe management system<br>ghalepaat@gmail.com</p>
            </div>
            <div class="footer">
              <p>This is an automated email. Please do not reply to this message.</p>
            </div>
          </div>
        </body>
      </html>
    `,
  };

  try {
    // Use ghalepaat@gmail.com as default if SMTP_USER is not set
    const smtpUser = process.env.SMTP_USER || "ghalepaat@gmail.com";
    const smtpPassword = process.env.SMTP_PASSWORD;
    
    if (!smtpPassword) {
      console.warn("SMTP_PASSWORD not configured. Email will not be sent.");
      console.log("Would send email:", {
        from: smtpUser,
        to: adminEmail,
        subject: emailSubject,
      });
      throw new Error("SMTP_PASSWORD environment variable is required to send emails");
    }

    // Create transporter with current credentials
    const transporter = createTransporter();

    // Verify transporter configuration
    await transporter.verify();
    console.log("SMTP connection verified successfully");
    
    // Send the email
    const info = await transporter.sendMail(mailOptions);
    console.log("Admin welcome email sent successfully!");
    console.log("Email details:", {
      messageId: info.messageId,
      to: adminEmail,
      from: smtpUser,
    });
  } catch (error: any) {
    console.error("Error sending admin welcome email:", error);
    console.error("Error details:", {
      message: error.message,
      code: error.code,
      response: error.response,
    });
    // Don't throw error - organization creation should still succeed even if email fails
    // Email failure should not prevent organization creation
  }
}

