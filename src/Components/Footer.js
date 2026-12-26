import React from 'react';
import {FaGithub, FaLinkedin, FaPhone} from "react-icons/fa";
import {GrMail} from "react-icons/gr";

const Footer = () => {
  return (
    <footer>
      <h4>Developed by Gandham SriRam</h4>
      
      <div className='footerLinks'>
        <a href="https://github.com/gandhamsriram" target='_blank' rel="noreferrer" aria-label="GitHub"><FaGithub/></a>
        <a href="https://www.linkedin.com/in/gandham-sriram-1b7789291/" target='_blank' rel="noreferrer" aria-label="LinkedIn"><FaLinkedin/></a>
        <a href="mailto:gandhamsriramguptha@gmail.com" target='_blank' rel="noreferrer" aria-label="Email"><GrMail/></a>
        <a href="tel:+919640994234" title='Call me: +91 9640994234' aria-label="Phone"><FaPhone/></a>
      </div>
    </footer>
  )
}

export default Footer;