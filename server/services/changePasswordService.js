import User from "../models/User.js";

export const changePasswordService = async(userId, oldPassword,newPassword) =>{
    const user = await User.findById(userId).select("+password");
    if(!user){
        throw new Error("User not found");
    }
    const isPasswordMatched = await user.comparePassword(oldPassword);
    // console.log(oldPassword, newPassword, user.password);
    if(!isPasswordMatched){
        throw new Error("Old password is incorrect");
    }
    if(newPassword.length < 8){
        throw new Error("New password must be at least 8 characters long");
    }
    const isSamePassword = await user.comparePassword(newPassword);
    if(isSamePassword){
        throw new Error("New password cannot be the same as the old password");
    }

    user.password = newPassword;
    await user.save();
    return user;
}