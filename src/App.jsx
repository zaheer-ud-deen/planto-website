import NavBar from "./components/NavBar";
import Home from "./pages/Home";
import Contact from "./pages/Contact";
import PlantType from "./pages/Planttype";
import { BrowserRouter, Routes, Route } from "react-router-dom";


function App() {
  return (
    <>
    <BrowserRouter>
     <NavBar />
    <Routes>
       <Route path="/" element={<Home />} />
      <Route path="/plant-type" element={<PlantType />} />
      <Route path="/contact" element={<Contact />} />
    </Routes>
    </BrowserRouter>

      
   
      
    </>
  );
}

export default App; 
