<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0; padding:0; background:#F2F2F2; font-family:'Segoe UI',Helvetica,Arial,sans-serif; color:#1E1E1E;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F2F2F2; padding:32px 16px;">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px; background:#FFFFFF; border-radius:20px; overflow:hidden; border:1px solid rgba(0,0,0,0.06);">

        <!-- Header -->
        <tr><td style="background:#1E1E1E; padding:28px 32px;">
          <div style="font-family:Georgia,'Times New Roman',serif; font-size:22px; font-weight:700; color:#FFFFFF; letter-spacing:-0.01em;">
            Vitorra<span style="color:#C5B27A;"> Holdings</span>
          </div>
          <div style="font-size:11px; letter-spacing:0.18em; text-transform:uppercase; color:rgba(255,255,255,0.45); margin-top:4px;">Limited</div>
        </td></tr>

        <!-- Body -->
        <tr><td style="padding:32px;">
          <p style="font-size:16px; margin:0 0 16px;">Hello {{ $firstName }},</p>
          <p style="font-size:15px; line-height:1.65; color:#454545; margin:0 0 18px;">
            Face ID sign-in was just set up for your Vitorra console account on <strong>{{ $device }}</strong> ({{ $when }}, Kampala time).
          </p>
          <p style="font-size:15px; line-height:1.65; color:#454545; margin:0 0 18px;">
            If that was you, there is nothing to do.
          </p>
          <p style="font-size:13px; line-height:1.6; color:#777; margin:0;">
            <strong>Wasn't you?</strong> Change your password straight away (Profile &rarr; Change password) and tell the IT Officer.
            Changing your password removes every Face ID device from your account.
          </p>
        </td></tr>

        <!-- Footer -->
        <tr><td style="padding:20px 32px; border-top:1px solid rgba(0,0,0,0.06); background:#FCFCFB;">
          <p style="font-size:12px; color:#aaa; margin:0;">Vitorra Holdings Limited · A security notice sent whenever a new device can sign in to your account.</p>
        </td></tr>

      </table>
    </td></tr>
  </table>
</body>
</html>
