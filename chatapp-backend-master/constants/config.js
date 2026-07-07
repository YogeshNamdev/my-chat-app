import "./runtime.js";

const normalizeOrigin = (origin = "") => origin.trim().replace(/\/+$/, "");

const corsOptions = {
  origin: function (origin, callback) {
    const allowedOrigins = [
      "http://localhost:5173",
      "http://127.0.0.1:5173",
      "http://localhost:4173",
      "http://127.0.0.1:4173",
      "http://10.75.159.253:8085",
      "http://10.75.159.253:5173",
      process.env.CLIENT_URL,
    ]
      .filter(Boolean)
      .map(normalizeOrigin);

    if (!origin || allowedOrigins.includes(normalizeOrigin(origin))) {
      return callback(null, true);
    }

    return callback(new Error("Not allowed by CORS"));
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  credentials: true,
};

const CHATTU_TOKEN = "chattu-token";

export { corsOptions, CHATTU_TOKEN };
