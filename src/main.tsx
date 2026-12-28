import { render } from 'preact'
import { openLibrary } from './storage'
import { App } from './App'
import './style.css'

const root = document.querySelector('#app')!
openLibrary()
  .then((projects) => render(<App initial={projects} />, root))
  .catch(() => {
    render(
      <div class="empty">
        <h2>Can’t open local storage</h2>
        <p>Allow site storage in this browser and reload to open your projects.</p>
      </div>,
      root,
    )
  })
