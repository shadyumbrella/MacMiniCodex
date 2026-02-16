const app = document.querySelector('#app');

app.innerHTML = `
  <main class="container">
    <h1>Web App Starter</h1>
    <p>Your project is ready. Start building from <code>src/main.js</code>.</p>
    <button id="count-btn" type="button">Clicked 0 times</button>
  </main>
`;

const button = document.querySelector('#count-btn');
let count = 0;

button?.addEventListener('click', () => {
  count += 1;
  button.textContent = `Clicked ${count} times`;
});
