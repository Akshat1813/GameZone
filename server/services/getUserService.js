import User from "../models/User.js";

export const getUserService = async (userId) => {
  const user = await User.findById(userId).select("-password");
//   console.log(user);
  if(!user){
    throw new Error("User not found");
  }
  return user;
};