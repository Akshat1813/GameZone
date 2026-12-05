
export const sendEmail = async ({ to, subject, html, text }) => {
  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": process.env.BREVO_API_KEY,
      },
      body: JSON.stringify({
        sender: {
          name: "GameZone",
          email: process.env.EMAIL_USER,
        },
        to: [
          {
            email: to,
          },
        ],
        subject,
        htmlContent: html,
        textContent: text,
      }),
    });

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.message || `Brevo API error: ${response.status}`,
      );
    }

    console.log("Email sent successfully:", result.messageId);

    return result;
  } catch (error) {
    console.error("Email sending failed:", error.message);
    throw error;
  }
};
