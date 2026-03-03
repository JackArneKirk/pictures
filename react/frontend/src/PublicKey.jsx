import React, { useEffect, useState } from 'react';

const PublicKey = () => {

  const [publicKey, setPublicKey] = useState([]);

  useEffect(() => {
    console.log("Fetching key...")
    fetch('/api/auth/publicKey')
      .then(response => response.text())
      .then(data => {
        setPublicKey(data);
      })
      .catch(error => {
        console.log("error: ", error)
      });
  }, []);


  return <p>{publicKey}</p>;
}

export default PublicKey;