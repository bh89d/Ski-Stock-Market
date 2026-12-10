import axios from "axios";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL,
    timeout: 60000
});


api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});


export async function getCompany() {
  const response = await api.get("/company");
  return response.data.data;
}

export async function getSingleStock(stockId: string) {
  const response = await api.get(`/stock/${stockId}`);
  return response.data.data;
}

export async function getStocks() {
  const response = await api.get(`/stock`);
  return response.data.data;
}

export async function getStockHistory(id: string) {
  const response = await api.get(`/stock/${id}/history`);
  return response.data.data;
}
export type MarketCandleDTO={stockId:string;gameDay:number;bucketTick:number;open:number;high:number;low:number;close:number;volume:number;trades:number;updates:number};
export async function getStockCandles(id:string,day:number):Promise<MarketCandleDTO[]> {return (await api.get(`/stock/${id}/candles`,{params:{day}})).data.data;}

export async function getSingleCompany(companyId: string) {
  const response = await api.get(`/company/${companyId}`);
  return response.data.data;
}

export async function getPortfolio() {
  const response = await api.get(`/portfolio`)
  return response.data.data;
}

export async function getLedger() {
  const response = await api.get(`/portfolio/ledger`);
  return response.data.data;
}

export async function tradeStock({ stockId, quantity, action, requestId } : tradeStockDTO) {
  const response = await api.post(action === "sell" ? "trade/sell" : "trade/buy", {
    stockId,
    quantity, requestId
  });
  return response.data.data;
}

export async function getUser() {
  const response = await api.get(`/user/me`);
  return response.data.data;
}
export async function getDashboard() { return (await api.get('/user/dashboard')).data.data; }
export type PendingOrderDTO={id:string;stockId:string;action:'BUY'|'SELL';kind:'LIMIT'|'STOP';quantity:number;triggerPrice:number;status:string;fillPrice:number|null;gameDay:number;reason:string|null};
export async function getOrders():Promise<PendingOrderDTO[]> {return (await api.get('/trade/orders')).data.data;}
export async function placeOrder(data:{stockId:string;action:string;kind:string;quantity:number;triggerPrice:number;requestId:string}){return (await api.post('/trade/orders',data)).data.data;}
export async function cancelOrder(id:string){return (await api.delete(`/trade/orders/${id}`)).data.data;}
export async function getGameFeed() { return (await api.get('/market/feed')).data.data; }
export async function savePreferences(data: {watchlist?:string[];onboardingDone?:boolean}) { return (await api.patch('/user/preferences',data)).data.data; }

export async function registerUser({username, password, email} : registerUserDTO) {
  const response = await api.post("/home/register",
    {
      username,
      password,
      email
    }
  );
  return response.data.data;
}

export async function loginUser({username, password} : loginUserDTO) {
  const response = await api.post("/home/login",{
    username, password
  });
  return response.data;
}

export async function getSingleStockPortfolio(stockId : string) {
  const response = await api.post("/portfolio/stock",{
    stockId
  });
  return response.data.data;
}

export async function getMarketClock() {
  const response = await api.get("/market/clock");
  return response.data;
}


export type loginUserDTO = {
  username : string, 
  password : string
}
export type registerUserDTO = {
  username : string,
  password : string,
  email : string
}

export type tradeStockDTO = {
  requestId?: string
  stockId : string
  quantity : number
  action : string
}

export type StockDTO = {
  events?: { id: string; headline: string; reason: string; direction: number; createdAt: string }[]
  allTimeHigh: number
  allTimeLow: number
  basePrice: number
  referencePrice?: number | null
  companyId: string
  currentPrice: number
  dayHigh: number
  dayLow: number
  previousClose: number
  stockId: string
  tickerSymbol: string
  volume: number
}

export type stockHistoryDTO = {
  gameDay?: number | null
  gameTick?: number | null
  price: number
  createdAt: string
}

export type companyDTO = {
  stock?: StockDTO & { priceHistory?: stockHistoryDTO[] }
  companyId: string
  description?: string
  riskProfile?: string
  companyName: string
  industry: string
  netWorth: number
  annualRevenue: number
  establishedAt: string
}

export type companyWithStockDTO = {
  companyId: string
  description?: string
  riskProfile?: string
  companyName: string
  industry: string
  netWorth: number
  annualRevenue: number
  establishedAt: string
  stock: StockDTO
}

export type PortfolioItemDTO = {
  portfolioId: string
  avgBuyPrice: number
  quantity: number
  stock : {
    stockId : string
    tickerSymbol : string
    currentPrice : number
    company : {
      companyName : string
    }
  }
}

export type marketClockDTO = {
  serverTime?: string
  tickMs?: number
  id : number
  currentPhase : string
  currentMarketTick : number
  currentTime : string
  days : number

}

export type LedgerItemDTO = {
  gameDay?: number | null
  gameTick?: number | null
  id: string
  stockId: string
  userId: string
  transaction: "BUY" | "SELL"
  quantity: number
  avgBuyPrice: number | null
  price: number
  time: string
  stock: StockDTO & {
    company: Omit<companyDTO, "companyId">
  }
}

export type CompanyStockTimeDTO = {
  company : companyWithStockDTO
  time : marketClockDTO
}

export type userDTO = {
  watchlist?: string[],
  onboardingDone?: boolean,
  userId : string,
  username : string,
  balance : number
}
