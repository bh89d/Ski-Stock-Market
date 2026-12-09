import express from "express";
import { buyStock, sellStock } from "../controllers/tradeController";
import { tokenVerification } from "../middlewares/authMiddleware";
import {listOrders,createOrder,cancelOrder} from '../controllers/pendingOrderController';

const Router = express.Router();
Router.get('/orders',tokenVerification,listOrders);
Router.post('/orders',tokenVerification,createOrder);
Router.delete('/orders/:id',tokenVerification,cancelOrder);

Router.post("/buy", tokenVerification, buyStock);
Router.post("/sell", tokenVerification, sellStock);


export default Router
