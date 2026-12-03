import cron from "node-cron";
import Session from "../models/Session.js";
import { sendEmail } from "./emailService.js";

const sendSessionReminders = async () => {
  try {
    const now = new Date();

    // Find sessions scheduled to start 2 hours from the current minute.
    const reminderStart = new Date(now);
    reminderStart.setSeconds(0, 0);
    reminderStart.setMinutes(reminderStart.getMinutes() + 120);

    const reminderEnd = new Date(reminderStart.getTime() + 60 * 1000);

    const upcomingSessions = await Session.find({
      scheduledDate: {
        $gte: reminderStart,
        $lt: reminderEnd,
      },
      sessionStatus: "Pending",
      "payment.status": "Paid",
      reminderEmailSent: false,
    })
      .populate("user", "name email")
      .populate("station", "stationNumber name")
      .populate("games", "name");

    for (const session of upcomingSessions) {
      try {
        if (!session.user?.email) {
          console.warn(
            `Reminder skipped: No email found for session ${session._id}`,
          );
          continue;
        }

        await sendEmail({
          to: session.user.email,
          subject: "Your GameZone session starts in 2 hours!",
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 25px; background: #0b0d0e; color: #ffffff; border-radius: 8px;">
              <h1 style="color: #c7ff39;">Your Gaming Session Is Coming Up!</h1>
              <p>Hi ${session.user.name},</p>
              <p>This is a friendly reminder that your GameZone gaming session is scheduled to start in approximately 2 hours.</p>
              <h3 style="color: #c7ff39;">Session Details</h3>
              <p><strong>Station:</strong> ${session.station?.name || session.station?.stationNumber || "N/A"}</p>
              <p><strong>Game:</strong> ${session.games?.name || "N/A"}</p>
              <p><strong>Scheduled Date:</strong> ${new Date(session.scheduledDate).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</p>
              <p><strong>Duration:</strong> ${session.durationInMinutes} minutes</p>
              <p style="color: #c7ff39; font-weight: bold;">We look forward to seeing you!</p>
              <p style="color: #999999;">The GameZone Team</p>
            </div>
          `,
          text: `Hi ${session.user.name}, this is a reminder that your GameZone session starts in approximately 2 hours. Station: ${session.station?.name || session.station?.stationNumber || "N/A"}. Game: ${session.games?.name || "N/A"}.`,
        });

        await Session.findByIdAndUpdate(session._id, {
          reminderEmailSent: true,
        });

        console.log(`Session reminder sent for session ${session._id}`);
      } catch (emailError) {
        console.error(
          `Session reminder failed for session ${session._id}:`,
          emailError.message,
        );
      }
    }
  } catch (error) {
    console.error("Session reminder scheduler error:", error.message);
  }
};

export const startSessionReminderScheduler = () => {
  cron.schedule("* * * * *", sendSessionReminders);

  console.log("Session reminder scheduler started.");
};
