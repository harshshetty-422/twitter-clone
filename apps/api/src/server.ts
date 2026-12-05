import express, { type Request, type Response } from "express";

const app = express();
const port = Number(process.env.PORT ?? 3001);

app.use(express.json());

app.get("/health", (_request: Request, response: Response) => {
  response.status(200).json({
    status: "ok",
    service: "twitter-clone-api",
  });
});

app.listen(port, () => {
  console.log(`API listening on http://localhost:${port}`);
});
