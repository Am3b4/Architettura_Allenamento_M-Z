import { render } from 'preact';
import { App } from './ui/App';
import { initTheme } from './ui/theme';
import './ui/styles.css';
import './ui/components.css';

initTheme();
render(<App />, document.getElementById('app')!);
