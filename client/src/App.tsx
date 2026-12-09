import { Routes ,Route, Navigate } from "react-router-dom";
import { CompanyList } from "./pages/companyListPage";
import { CompanyPage } from "./pages/companyPage";
import { SignUp } from "./pages/auth/signUp";
import { SignIn } from "./pages/auth/signIn";
import { UserPortfolio } from "./pages/portflioPage";
import { UserLedger } from "./pages/ledgerPage";
import { GameHeader } from "./components/header";
import { NewsPage } from "./pages/newsPage";
import { ResultsPage } from './pages/resultsPage';
import { Notifications } from './components/notifications';


function App() {
  return (
    <><GameHeader /><Notifications /><Routes>
      <Route path="/results" element={<ResultsPage />} />
      <Route path = "/" element = {<Navigate to="/home" replace />} />
      <Route path = "/home" element = {<CompanyList />} />
      <Route path="/news" element={<NewsPage />} />
      <Route path = "/company/:companyId" element = {<CompanyPage />} />
      <Route path = "/home/register" element = {<SignUp />} />
      <Route path = "/home/signin" element = {<SignIn />} />
      <Route path = "/user/portfolio" element = {<UserPortfolio />}></Route>
      <Route path = "/user/transactions" element = {<UserLedger />}></Route>
    </Routes></>
  );
}

export default App;
