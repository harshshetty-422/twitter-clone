import express, { type Request, type Response } from "express";
import { handleApiError, sendApiError } from "./middleware/errors.js";
import { createProfilesRouter } from "./routes/profiles.js";
import { restrictedCors } from "./middleware/cors.js";
import { createPostsRouter } from "./routes/posts.js";
import { createFeedRouter } from "./routes/feed.js";
import { createRepliesRouter } from "./routes/replies.js";
import { createAvatarRouter } from "./routes/avatar.js";
import { createMediaRouter } from "./routes/media.js";
import { createNotificationsRouter } from "./routes/notifications.js";
import { limitApiTraffic } from "./middleware/rate-limit.js";
import { securityHeaders } from "./middleware/security-headers.js";

export const app = express();

app.use(securityHeaders);
app.use(restrictedCors);
app.use(express.json());

app.get("/health", (_request: Request, response: Response) => {
  response.status(200).json({ status: "ok", service: "twitter-clone-api" });
});

// Health and CORS preflight stay available; API requests receive bounded protection.
app.use("/api", limitApiTraffic);

app.use("/api/profiles", createAvatarRouter());
app.use("/api/media", createMediaRouter());
app.use("/api/profiles", createProfilesRouter());
app.use("/api", createRepliesRouter());
app.use("/api/posts", createPostsRouter());
app.use("/api/feed", createFeedRouter());
app.use("/api/notifications", createNotificationsRouter());

app.use((_request, response) => { sendApiError(response, "NOT_FOUND"); });
app.use(handleApiError);
