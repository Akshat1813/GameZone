import User from "../models/User.js";
import Session from "../models/Session.js";

const getCustomerStats = async (userIds) => {
  const stats = await Session.aggregate([
    {
      $match: {
        user: { $in: userIds },
      },
    },
    {
      $group: {
        _id: "$user",
        totalBookings: { $sum: 1 },
        completedSessions: {
          $sum: {
            $cond: [{ $eq: ["$sessionStatus", "Completed"] }, 1, 0],
          },
        },
        cancelledSessions: {
          $sum: {
            $cond: [{ $eq: ["$sessionStatus", "Cancelled"] }, 1, 0],
          },
        },
        totalSpent: {
          $sum: {
            $cond: [
              { $ne: ["$payment.status", "Refunded"] },
              { $ifNull: ["$payment.paidAmount", 0] },
              0,
            ],
          },
        },
        pendingAmount: {
          $sum: {
            $cond: [
              { $ne: ["$payment.status", "Refunded"] },
              { $ifNull: ["$payment.pendingAmount", 0] },
              0,
            ],
          },
        },
        lastBookingDate: { $max: "$scheduledDate" },
      },
    },
  ]);

  return new Map(stats.map((item) => [item._id.toString(), item]));
};

export const getAllCustomersService = async () => {
  const customers = await User.find({ role: "user" })
    .select("name email phone dob gamerTag memberSince createdAt")
    .sort({ createdAt: -1 })
    .lean();

  const userIds = customers.map((customer) => customer._id);
  const statsMap = await getCustomerStats(userIds);

  return customers.map((customer) => {
    const stats = statsMap.get(customer._id.toString());

    return {
      ...customer,
      stats: {
        totalBookings: stats?.totalBookings || 0,
        completedSessions: stats?.completedSessions || 0,
        cancelledSessions: stats?.cancelledSessions || 0,
        totalSpent: stats?.totalSpent || 0,
        pendingAmount: stats?.pendingAmount || 0,
        lastBookingDate: stats?.lastBookingDate || null,
      },
    };
  });
};

export const getCustomerByIdService = async (customerId) => {
  const customer = await User.findOne({
    _id: customerId,
    role: "user",
  })
    .select("name email phone dob gamerTag memberSince createdAt")
    .lean();

  if (!customer) {
    throw new Error("Customer not found");
  }

  const [statsMap, sessions] = await Promise.all([
    getCustomerStats([customer._id]),
    Session.find({ user: customerId })
      .select("-otp")
      .populate({
        path: "station",
        select: "stationNumber name platform",
        populate: {
          path: "platform",
          select: "name",
        },
      })
      .populate({
        path: "games",
        populate: {
          path: "platforms",
          select: "name",
        },
      })
      .sort({ scheduledDate: -1 })
      .lean(),
  ]);

  const stats = statsMap.get(customer._id.toString());

  return {
    ...customer,
    stats: {
      totalBookings: stats?.totalBookings || 0,
      completedSessions: stats?.completedSessions || 0,
      cancelledSessions: stats?.cancelledSessions || 0,
      totalSpent: stats?.totalSpent || 0,
      pendingAmount: stats?.pendingAmount || 0,
      lastBookingDate: stats?.lastBookingDate || null,
    },
    sessions,
  };
};

export const updateCustomerService = async (customerId, customerData) => {
  const customer = await User.findOne({
    _id: customerId,
    role: "user",
  });

  if (!customer) {
    throw new Error("Customer not found");
  }

  const allowedFields = ["name", "email", "phone", "gamerTag", "dob"];

  allowedFields.forEach((field) => {
    if (Object.prototype.hasOwnProperty.call(customerData, field)) {
      customer[field] = customerData[field];
    }
  });

  if (customerData.dob !== undefined) {
    const dob = new Date(customerData.dob);

    if (Number.isNaN(dob.getTime())) {
      throw new Error("Please enter a valid date of birth");
    }

    customer.dob = dob;
  }

  try {
    await customer.save();
  } catch (error) {
    if (error.code === 11000) {
      const duplicateField = Object.keys(error.keyPattern || {})[0];

      const messages = {
        email: "This email address is already registered.",
        phone: "This phone number is already registered.",
        gamerTag: "This gamer tag is already taken.",
      };

      throw new Error(
        messages[duplicateField] ||
          "A customer with these details already exists.",
      );
    }

    throw error;
  }

  return {
    _id: customer._id,
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
    gamerTag: customer.gamerTag,
    dob: customer.dob,
    memberSince: customer.memberSince,
    createdAt: customer.createdAt,
  };
};
