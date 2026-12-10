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
    throw new Error((data && data.error) || 'Request failed (${res.status})');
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

function Poll(id, txt, vote) {
	this.id = id;
	this.txt = txt;
	this.vote = vote;
	
};
const pollsArr = [new Poll(0, "demoLang", 2)];

function App() {
  return (
    <div className="container">
      <h1>Poll Board</h1>
      <p className="muted">TODO: build the app here.Gurl</p>
    </div>
  );
}

let txt = "";
function PollForm(poll){
	const [txt, setTxt] = useState("");
	
	function handleChange(e){
		setTxt(e.target.value);
	}
	
	function onCreated(e){
		e.preventDefault();
		pollsArr.push(new Poll(pollsArr.length), txt, 0);
		
		
		alert(txt);
	}
	
	return (
		<form onSubmit={onCreated}>
			<label>Best Programming Language: 
				<input type="text" value={txt} onChange ={handleChange}/>
			</label>
			<input type="submit" value="CREATE POLL"/>
		
		</form>
	);
}

function PollList(){}
function PollCard(){}
function PollResults(){}
function ResultBar(){}



const root = ReactDOM.createRoot(document.getElementById('root'));

root.render(<App />);
root.render(<PollForm poll={txt} />);
