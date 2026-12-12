// 拼豆标准色卡（108 色，按色系分组）
export const BEAD_COLORS = [
  // 灰阶（14）
  { name: '纯白', hex: '#FFFFFF', group: '灰阶' },
  { name: '象牙白', hex: '#FFFBF0', group: '灰阶' },
  { name: '冷白', hex: '#F2F6F9', group: '灰阶' },
  { name: '米白', hex: '#F6F1E4', group: '灰阶' },
  { name: '浅灰', hex: '#DFE3E8', group: '灰阶' },
  { name: '珍珠灰', hex: '#D9D4CC', group: '灰阶' },
  { name: '银灰', hex: '#B9C0C7', group: '灰阶' },
  { name: '中灰', hex: '#8F979F', group: '灰阶' },
  { name: '铅灰', hex: '#737C85', group: '灰阶' },
  { name: '深灰', hex: '#5C636B', group: '灰阶' },
  { name: '铁灰', hex: '#4E555D', group: '灰阶' },
  { name: '石墨', hex: '#3A3E44', group: '灰阶' },
  { name: '炭黑', hex: '#2A2D31', group: '灰阶' },
  { name: '黑色', hex: '#1F2124', group: '灰阶' },

  // 肤色与大地色（16）
  { name: '浅肤', hex: '#FFE3CE', group: '大地' },
  { name: '肤色', hex: '#FFD9C0', group: '大地' },
  { name: '杏肤', hex: '#FFD1A9', group: '大地' },
  { name: '蜜肤', hex: '#E5B08C', group: '大地' },
  { name: '奶咖', hex: '#E7CFB9', group: '大地' },
  { name: '奶茶', hex: '#F0C9A8', group: '大地' },
  { name: '浅卡其', hex: '#D2B49A', group: '大地' },
  { name: '浅棕', hex: '#C39A72', group: '大地' },
  { name: '陶土', hex: '#C97C5D', group: '大地' },
  { name: '驼色', hex: '#9A6B49', group: '大地' },
  { name: '赤陶', hex: '#A45A3F', group: '大地' },
  { name: '棕色', hex: '#8B5E3C', group: '大地' },
  { name: '咖啡', hex: '#6B4A32', group: '大地' },
  { name: '可可', hex: '#5C3A28', group: '大地' },
  { name: '巧克力', hex: '#4A2E1F', group: '大地' },
  { name: '乌木', hex: '#332216', group: '大地' },

  // 红粉（20）
  { name: '婴儿粉', hex: '#FFE1E6', group: '红粉' },
  { name: '浅粉', hex: '#FBD3DC', group: '红粉' },
  { name: '棉花糖', hex: '#FFC2CF', group: '红粉' },
  { name: '樱花', hex: '#F79AB2', group: '红粉' },
  { name: '玫红', hex: '#E8557F', group: '红粉' },
  { name: '亮玫粉', hex: '#FF7FB2', group: '红粉' },
  { name: '荧光粉', hex: '#FF4D9D', group: '红粉' },
  { name: '草莓', hex: '#FF6F91', group: '红粉' },
  { name: '覆盆子', hex: '#D94F70', group: '红粉' },
  { name: '番茄红', hex: '#F05A28', group: '红粉' },
  { name: '珊瑚', hex: '#FF7557', group: '红粉' },
  { name: '浅珊瑚', hex: '#FF9E8A', group: '红粉' },
  { name: '蜜桃', hex: '#FFB3A0', group: '红粉' },
  { name: '豆沙', hex: '#C98C8C', group: '红粉' },
  { name: '正红', hex: '#E33B3B', group: '红粉' },
  { name: '宝石红', hex: '#ED2E5B', group: '红粉' },
  { name: '苋红', hex: '#C2185B', group: '红粉' },
  { name: '砖红', hex: '#B33A2B', group: '红粉' },
  { name: '绯红', hex: '#A61B29', group: '红粉' },
  { name: '酒红', hex: '#7D2B3B', group: '红粉' },

  // 橙黄（16）
  { name: '淡奶油', hex: '#FFF7CC', group: '橙黄' },
  { name: '奶油黄', hex: '#FFEFA8', group: '橙黄' },
  { name: '柠檬', hex: '#F7E04B', group: '橙黄' },
  { name: '亮黄', hex: '#FFE800', group: '橙黄' },
  { name: '亮柠檬', hex: '#F2D400', group: '橙黄' },
  { name: '暖黄', hex: '#FFC531', group: '橙黄' },
  { name: '香槟金', hex: '#FFD666', group: '橙黄' },
  { name: '杏黄', hex: '#FBCB78', group: '橙黄' },
  { name: '浅橙', hex: '#FFB46B', group: '橙黄' },
  { name: '金橙', hex: '#FFAA33', group: '橙黄' },
  { name: '橘橙', hex: '#F98A1E', group: '橙黄' },
  { name: '荧光橙', hex: '#FF7A00', group: '橙黄' },
  { name: '南瓜', hex: '#E67112', group: '橙黄' },
  { name: '赭橙', hex: '#C85A00', group: '橙黄' },
  { name: '芥末', hex: '#D9A400', group: '橙黄' },
  { name: '琥珀', hex: '#E0B000', group: '橙黄' },

  // 绿色（16）
  { name: '嫩芽', hex: '#EAF7C9', group: '绿色' },
  { name: '嫩青', hex: '#DFF5C0', group: '绿色' },
  { name: '浅草', hex: '#C3E8A0', group: '绿色' },
  { name: '薄荷', hex: '#A9E5C7', group: '绿色' },
  { name: '黄绿', hex: '#A5D76A', group: '绿色' },
  { name: '荧光青柠', hex: '#B4F08A', group: '绿色' },
  { name: '草绿', hex: '#7CC242', group: '绿色' },
  { name: '荧光绿', hex: '#7CFF3D', group: '绿色' },
  { name: '橄榄绿', hex: '#6AA84F', group: '绿色' },
  { name: '苹果绿', hex: '#4E9E2F', group: '绿色' },
  { name: '深绿', hex: '#2F7D3A', group: '绿色' },
  { name: '松针绿', hex: '#0F6B4F', group: '绿色' },
  { name: '墨绿', hex: '#23523F', group: '绿色' },
  { name: '军绿', hex: '#5E6B3C', group: '绿色' },
  { name: '翡翠', hex: '#3BAF8E', group: '绿色' },
  { name: '蓝绿', hex: '#2E9E9A', group: '绿色' },

  // 蓝色（14）
  { name: '水蓝', hex: '#E3F4FB', group: '蓝色' },
  { name: '冰蓝', hex: '#BFE3F7', group: '蓝色' },
  { name: '晴空', hex: '#9DD9F3', group: '蓝色' },
  { name: '湖蓝', hex: '#57C4D6', group: '蓝色' },
  { name: '海洋蓝', hex: '#38A8D8', group: '蓝色' },
  { name: '荧光蓝', hex: '#00C2FF', group: '蓝色' },
  { name: '天蓝', hex: '#5AA8EA', group: '蓝色' },
  { name: '牛仔蓝', hex: '#4B6FA8', group: '蓝色' },
  { name: '灰蓝', hex: '#7A93AD', group: '蓝色' },
  { name: '宝蓝', hex: '#2F5FC4', group: '蓝色' },
  { name: '群青', hex: '#1F4E9E', group: '蓝色' },
  { name: '藏青', hex: '#1E2A4A', group: '蓝色' },
  { name: '深海蓝', hex: '#0B2D6B', group: '蓝色' },
  { name: '午夜蓝', hex: '#0A1F3D', group: '蓝色' },

  // 紫色（12）
  { name: '薰衣草白', hex: '#F0E6FF', group: '紫色' },
  { name: '浅紫', hex: '#CBB6EC', group: '紫色' },
  { name: '淡紫', hex: '#E3D0FF', group: '紫色' },
  { name: '兰花紫', hex: '#D19CF0', group: '紫色' },
  { name: '香芋紫', hex: '#B084D9', group: '紫色' },
  { name: '电光紫', hex: '#A64DFF', group: '紫色' },
  { name: '葡萄紫', hex: '#8757C7', group: '紫色' },
  { name: '紫罗兰', hex: '#9B59B6', group: '紫色' },
  { name: '深紫', hex: '#5B3E86', group: '紫色' },
  { name: '靛紫', hex: '#4A2C7A', group: '紫色' },
  { name: '茄紫', hex: '#7B2D8E', group: '紫色' },
  { name: '品红紫', hex: '#FF6EE0', group: '紫色' }
]

// 色号：按色系前缀 + 组内序号，如 R-01、G-01
const GROUP_PREFIX = {
  灰阶: 'K',
  大地: 'E',
  红粉: 'R',
  橙黄: 'O',
  绿色: 'G',
  蓝色: 'B',
  紫色: 'P'
}

const counters = {}
BEAD_COLORS.forEach((c) => {
  const prefix = GROUP_PREFIX[c.group] || 'X'
  counters[prefix] = (counters[prefix] || 0) + 1
  c.code = `${prefix}-${String(counters[prefix]).padStart(2, '0')}`
})

export const DEFAULT_COLOR = '#1F2124'
