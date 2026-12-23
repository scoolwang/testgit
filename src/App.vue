<template>
  <main class="hello">
    <h1>Hello World</h1>
    <p class="subtitle">Vue 3 + Vite</p>
  </main>
</template>

<style>
* {
  box-sizing: border-box;
}

html,
body,
#app {
  min-height: 100%;
  margin: 0;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto,
    'Helvetica Neue', Arial, sans-serif;
  color: #1f2937;
  background: #f8fafc;
}

.hello {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 24px;
}

.hello h1 {
  margin: 0;
  font-size: 56px;
  font-weight: 700;
  color: #42b883;
}

.subtitle {
  margin: 12px 0 0;
  font-size: 18px;
  color: #64748b;
}
</style>
