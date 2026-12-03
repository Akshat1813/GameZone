import User from "../models/User.js";
import generateToken from "../utils/generateToken.js";

export const loginUserService = async (data) => {
  const { email, password } = data;
  if (!email || !password) {
    throw new Error("Please provide email and password");
  }
  const user = await User.findOne({ email }).select("+password");
    // console.log(user);
    if (!user) {
      throw new Error("User does not exist");
    }

    const isPasswordMatched = await user.comparePassword(password);
    if (!isPasswordMatched) {
      throw new Error("Incorrect Credentials");
    }
  
    user.password = undefined; 
    return {
      success: true,
      message: "Login successful",
      token: generateToken(user._id),
      user,
    }
};