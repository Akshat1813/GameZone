import User from "../models/User.js";
import generateToken from "../utils/generateToken.js";
import { sendEmail } from "./emailService.js";

export const registerUserService = async (data) => {
  const { name, email, password, phone, dob, gamerTag } = data;

  if (!email || !password || !name || !phone || !dob || !gamerTag) {
    throw new Error("All fields are required");
  }

  if (password.length < 8) {
    throw new Error("Password must be at least 8 characters long");
  }

  if (name.length < 2 || name.length > 50) {
    throw new Error("Name must be between 2 and 50 characters long");
  }

  if (!/^[a-zA-Z\s]+$/.test(name)) {
    throw new Error("Name can only contain letters and spaces");
  }

  const existingUser = await User.findOne({
    $or: [{ email }, { phone }, { gamerTag }],
  });

  if (existingUser) {
    if (existingUser.email === email)
      throw new Error("Email already registered");

    if (existingUser.phone === phone)
      throw new Error("Phone number already registered");

    if (existingUser.gamerTag === gamerTag)
      throw new Error("Gamer tag already exists");
  }

  const user = await User.create({
    name,
    email,
    password,
    phone,
    dob,
    gamerTag,
  });
    try {
    await sendEmail({
      to: email,
      subject: "Welcome to GameZone!",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 25px; background: #0b0d0e; color: #ffffff; border-radius: 8px;">
          <h1 style="color: #c7ff39;">Welcome to GameZone!</h1>
          <p>Hi ${name},</p>
          <p>Your GameZone account has been created successfully.</p>
          <p>You can now explore our games, choose your favourite gaming station, and book your next gaming session.</p>
          <p style="color: #c7ff39; font-weight: bold;">Game on!</p>
          <p style="color: #999999;">The GameZone Team</p>
        </div>
      `,
      text: `Hi ${name}, welcome to GameZone! Your account has been created successfully. Game on!`,
    });
  } catch (emailError) {
    console.error("Welcome email failed:", emailError.message);
  }
user.password = undefined; 
  return {
    success: true,
    message: "User registered successfully",
    token: generateToken(user._id),
    user,
  };
};
