import express, { type Request, type Response } from "express";
import { handleApiError, sendApiError } from "./middleware/errors.js";

export const app = express();

app.use(express.json());

app.get("/health", (_request: Request, response: Response) => {
  response.status(200).json({ status: "ok", service: "twitter-clone-api" });
});

app.use((_request, response) => { sendApiError(response, "NOT_FOUND"); });
app.use(handleApiError);
