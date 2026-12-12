<script>
import { seedDemoProject } from './utils/projects'

export default {
  onLaunch() {
    // 首次启动时写入一个示例作品，让空白首页有内容可看
    seedDemoProject()
  }
}
</script>

<style>
@import './styles/icons.css';

page,
:root {
  --bg: #f3f4f6;
  --surface: #ffffff;
  --surface-2: #f7f8fa;
  --surface-3: #eceef1;
  --text-1: #191b1e;
  --text-2: #626871;
  --text-3: #9aa0a8;
  --line: rgba(23, 24, 27, 0.08);
  --line-strong: rgba(23, 24, 27, 0.14);
  --accent: #ff6a3d;
  --accent-ink: #e2552a;
  --accent-soft: rgba(255, 106, 61, 0.12);
  --shadow-1: 0 4px 16px rgba(20, 22, 26, 0.08);
  --shadow-2: 0 10px 30px rgba(20, 22, 26, 0.16);
  --radius: 16px;
  font-family: -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Helvetica Neue',
    'Microsoft YaHei', sans-serif;
  color: var(--text-1);
  background-color: var(--bg);
  -webkit-tap-highlight-color: transparent;
}

@media (prefers-color-scheme: dark) {
  page,
  :root {
    --bg: #0f1012;
    --surface: #1a1c1f;
    --surface-2: #212327;
    --surface-3: #2a2d32;
    --text-1: #f2f3f5;
    --text-2: #a5abb3;
    --text-3: #737983;
    --line: rgba(255, 255, 255, 0.08);
    --line-strong: rgba(255, 255, 255, 0.16);
    --accent: #ff7a50;
    --accent-ink: #ff8f6b;
    --accent-soft: rgba(255, 122, 80, 0.16);
    --shadow-1: 0 4px 16px rgba(0, 0, 0, 0.4);
    --shadow-2: 0 10px 30px rgba(0, 0, 0, 0.52);
  }
}

view,
text,
image,
scroll-view {
  box-sizing: border-box;
}

text {
  line-height: 1.35;
}
</style>
