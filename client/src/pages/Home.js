import React from "react";
import { useNavigate } from "react-router-dom";
import Auth from "../utils/auth"
import Container from "react-bootstrap/Container";
import Header from "../components/Header";

export default function Home() {
  const navigate = useNavigate();
  const loggedIn = Auth.loggedIn();

  return (
    <div className="homepage">
      <Header />
      <Container className="home d-flex flex-column align-items-center justify-content-center flex-wrap text-center">
        <h1 className="home-title">Your Daily Workout Partner</h1>
        <p className="home-text">Set your goal and get a daily plan powered by real activity.</p>
        <button className="home-btn" onClick={() => navigate("/get-started")}>Get Started</button>
        {!loggedIn && <p className="mt-3">Already have an account? <span role="button" onClick={() => navigate('/login')} style={{textDecoration:'underline'}}>Log in</span></p>}
      </Container>
    </div>
  );
}
