import jwt from "jsonwebtoken";
import { ErrorHandler } from "../utils/utility.js";
import { adminSecretKey } from "../constants/runtime.js";
import { TryCatch } from "./error.js";
import { CHATTU_TOKEN } from "../constants/config.js";
import { User } from "../models/user.js";
import { cookieOptions, SESSION_EXPIRES_IN } from "../utils/features.js";

const isAuthenticated = TryCatch(async (req, res, next) => {
  const token = req.cookies[CHATTU_TOKEN];
  if (!token)
    return next(new ErrorHandler("Please login to access this route", 401));

  const decodedData = jwt.verify(token, process.env.JWT_SECRET);
  const user = await User.findById(decodedData._id, "active");
  if (!user || !user.active)
    return next(new ErrorHandler("Please login to access this route", 401));

  req.user = decodedData._id;
  const refreshedToken = jwt.sign({ _id: decodedData._id }, process.env.JWT_SECRET, {
    expiresIn: SESSION_EXPIRES_IN,
  });
  res.cookie(CHATTU_TOKEN, refreshedToken, cookieOptions);

  next();
});

const adminOnly = (req, res, next) => {
  const token = req.cookies["chattu-admin-token"];

  if (!token)
    return next(new ErrorHandler("Only Admin can access this route", 401));

  const decodedData = jwt.verify(token, process.env.JWT_SECRET);

  const isMatched = decodedData?.secretKey === adminSecretKey;

  if (!isMatched)
    return next(new ErrorHandler("Only Admin can access this route", 401));

  const refreshedToken = jwt.sign({ secretKey: adminSecretKey }, process.env.JWT_SECRET, {
    expiresIn: SESSION_EXPIRES_IN,
  });
  res.cookie("chattu-admin-token", refreshedToken, cookieOptions);

  next();
};

const socketAuthenticator = async (err, socket, next) => {
  try {
    if (err) return next(err);

    const authToken = socket.request.cookies[CHATTU_TOKEN];

    if (!authToken)
      return next(new ErrorHandler("Please login to access this route", 401));

    const decodedData = jwt.verify(authToken, process.env.JWT_SECRET);

    const user = await User.findById(decodedData._id);

    if (!user || !user.active)
      return next(new ErrorHandler("Please login to access this route", 401));

    socket.user = user;

    return next();
  } catch (error) {
    console.log(error);
    return next(new ErrorHandler("Please login to access this route", 401));
  }
};

export { isAuthenticated, adminOnly, socketAuthenticator };
