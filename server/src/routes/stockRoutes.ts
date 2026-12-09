import express from "express";
import { getStocks, getStockHistory, getSingleStock, getStockCandles } from "../controllers/stockController";

const router = express.Router();

router.get("/", getStocks);
router.get("/:id/history", getStockHistory);
router.get("/:id/candles", getStockCandles);
router.get("/:id", getSingleStock);

export default router;
