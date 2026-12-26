import { Link, Route, Routes } from "react-router-dom";
import Nav from './Components/Navbar';
import Footer from "./Components/Footer";
import Home from "./Components/Home";
import About from "./Components/About";
import Resume from "./Components/Resume";
import Project from "./Components/Projects";
import MoveToTop from "./Components/MoveToTop";

function NotFound() {
  return (
    <div className="HomePage" style={{ justifyContent: "center", textAlign: "center", minHeight: "60vh" }}>
      <div className="HomeText">
        <h1>404</h1>
        <p style={{ marginBottom: "24px" }}>The page you are looking for does not exist.</p>
        <div className="hero-ctas" style={{ justifyContent: "center" }}>
          <Link to="/" className="btn-primary">
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}

function App() {
  return (
    <div>
      <div className="bg-blobs">
        <div className="blob blob-1"></div>
        <div className="blob blob-2"></div>
        <div className="blob blob-3"></div>
      </div>

      <Nav />
      <MoveToTop />

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/About" element={<About />} />
        <Route path="/Project" element={<Project />} />
        <Route path="/Resume" element={<Resume />} />
        <Route path="*" element={<NotFound />} />
      </Routes>

      <Footer />
    </div>
  );
}

export default App;
