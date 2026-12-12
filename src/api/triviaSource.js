// API module: gets one tie-break question from Open Trivia DB, which limits requests per IP.
const TRIVIA_URL = "https://opentdb.com/api.php";

function triviaError(code) {
  return Object.assign(new Error("Could not load a trivia question"), { code });
}

// Gets one multiple-choice question: { question, category, difficulty, answers, correctAnswer }.
export function getTieBreakQuestion() {
  // url3986 encoding keeps quotes and symbols safe; we decode every text field below.
  const params = new URLSearchParams({ amount: 1, type: "multiple", encode: "url3986" });

  function checkResponseACB(response) {
    if (response.status === 429) throw triviaError("rate-limit");
    if (!response.ok) throw triviaError("unavailable");
    return response.json();
  }

  function questionACB(data) {
    if (data.response_code === 5) throw triviaError("rate-limit");
    if (data.response_code === 1) throw triviaError("empty");
    if (data.response_code !== 0) throw triviaError("unavailable");

    const raw = data.results?.[0];
    if (!raw?.question || !raw.correct_answer || raw.incorrect_answers?.length !== 3) throw triviaError("empty");
    const correctAnswer = decodeURIComponent(raw.correct_answer);
    const answers = raw.incorrect_answers.map(decodeURIComponent);
    // Put the correct answer at a random place among the wrong ones.
    answers.splice(Math.floor(Math.random() * (answers.length + 1)), 0, correctAnswer);

    return {
      question: decodeURIComponent(raw.question),
      category: decodeURIComponent(raw.category),
      difficulty: raw.difficulty,
      answers,
      correctAnswer,
    };
  }

  return fetch(TRIVIA_URL + "?" + params, { signal: AbortSignal.timeout(10000) })
    .then(checkResponseACB).then(questionACB);
}
