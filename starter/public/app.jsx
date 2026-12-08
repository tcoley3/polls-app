const { useState, useEffect } = React;

// ---------- Provided helpers ----------
// Calls the API and returns the parsed JSON. Throws an Error (with the server's
// message when there is one) if the response status is not 2xx.
async function api(url, options) {
  const res = await fetch(url, options);
  let data = null;
  try {
    data = await res.json();
  } catch (err) {
    // response had no JSON body
  }
  if (!res.ok) {
    throw new Error((data && data.error) || `Request failed (${res.status})`);
  }
  return data;
}

// Sends `body` as JSON with POST and returns the parsed JSON response.
function postJson(url, body) {
  return api(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

// ---------- TODO: your components ----------
// Build the components described in the assignment (App, PollForm, PollList,
// PollCard, PollResults, ResultBar). You may put them all in this file.

function App() {
  return (
    <div className="container">
      <h1>Poll Board</h1>
      <p className="muted">TODO: build the app here.</p>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
