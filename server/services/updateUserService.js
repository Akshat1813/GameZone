import User from "../models/User.js";


export const updateUserService = async (userId, data) => {
    const updateData = {
        name : data.name,
        dob: data.dob,
        phone: data.phone,
        gamerTag: data.gamerTag,
    }
    if(!updateData.name || !updateData.dob || !updateData.phone || !updateData.gamerTag){
        throw new Error("All fields are required");
    }

    if(updateData.name.length < 2 || updateData.name.length > 50) {
    throw new Error("Name must be between 2 and 50 characters long");
  }

  if (!/^[a-zA-Z\s]+$/.test(updateData.name)) {
    throw new Error("Name can only contain letters and spaces");
  }

  if(!/^\d{10}$/.test(updateData.phone)) {
    throw new Error("Phone number must be 10 digits long");
  }

  const existingUser = await User.findOne({ gamerTag: updateData.gamerTag, _id: { $ne: userId } });
  if (existingUser) {
    throw new Error("Gamer tag already exists");
  }

  const existingUserByPhone = await User.findOne({ phone: updateData.phone, _id: { $ne: userId } });
  if (existingUserByPhone) {
    throw new Error("Phone number already exists");
  }

    const user = await User.findByIdAndUpdate(userId, updateData, {runValidators: true, returnDocument: "after"});
    return user;
}
