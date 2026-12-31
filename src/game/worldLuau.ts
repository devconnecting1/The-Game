/**
 * Mapa do Mundo no Roblox: um ModuleScript com os dados (os mesmos da web) e um
 * LocalScript próprio. Tudo é criado só no aparelho do jogador, por blocos em volta
 * da câmera, então o mundo grande não pesa no servidor nem no celular.
 */
import { toRobloxGeometry } from './rbxlxBuilder';
import type { RGB } from './sceneTypes';
import {
  CITY_LABEL_HEIGHT,
  cityTier,
  getWorldMap,
  PLACE_INFO,
  placeLabelHeight,
  PLACE_SCALE,
  REGION_NAMES,
  WORLD_CAMERA_LIMIT,
  WORLD_CHUNK,
  WORLD_HALF,
  WORLD_MIST_FULL,
  WORLD_MIST_START,
  WORLD_PREFABS,
  WORLD_TILE,
  type PrefabKey,
  type PropInstance,
  type WorldPart,
} from './worldMapSpec';
import { BOT_RULES, botPower, GATHER_RULES, maxGatherTeams } from './gathering';

/** O mundo fica longe da vila, no eixo X, para um nunca aparecer no outro. */
export const WORLD_ROBLOX_ORIGIN_X = 6000;

const SHAPE_CODE = { wedge: 1, cylinder: 2, ball: 3 } as const;

function num(v: number, digits = 2): string {
  if (!Number.isFinite(v)) return '0';
  const f = 10 ** digits;
  const r = Math.round(v * f) / f;
  return r === 0 ? '0' : String(r);
}

function lua(text: string): string {
  return `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

export function buildWorldDataLuau(): string {
  const map = getWorldMap();
  const palette: string[] = [];
  const colorIndex = (c: RGB): number => {
    const key = `{${num(c[0], 3)},${num(c[1], 3)},${num(c[2], 3)}}`;
    let i = palette.indexOf(key);
    if (i < 0) {
      palette.push(key);
      i = palette.length - 1;
    }
    return i + 1;
  };

  // {sx,sy,sz,x,y,z,cor,forma,giro,rolo,brilho}
  const row = (p: WorldPart): string => {
    const geo = toRobloxGeometry(p);
    const [sx, sy, sz] = geo.size;
    const [x, y, z] = p.position;
    const shape = p.corner ? 4 : p.shape ? SHAPE_CODE[p.shape] : 0;
    const yaw = p.shape === 'cylinder' ? 0 : (p.rotation?.[1] ?? 0);
    const roll = geo.rotation?.[2] ?? 0;
    const glow = p.name.startsWith('Fogo') ? 1 : p.name.startsWith('Janela') ? 2 : 0;
    return `{${num(sx)},${num(sy)},${num(sz)},${num(x, 3)},${num(y, 3)},${num(z, 3)},${colorIndex(p.color)},${shape},${num(yaw, 3)},${num(roll, 4)},${glow}}`;
  };

  const prefabKeys = Object.keys(WORLD_PREFABS) as PrefabKey[];
  const prefabs = prefabKeys
    .map((key) => `\t\t${key} = {${WORLD_PREFABS[key].map(row).join(',')}},`)
    .join('\n');

  // Modelos repetidos por bloco: sequência plana de índice, x, z, giro, escala
  const chunks = new Map<string, string[]>();
  const chunkKey = (x: number, z: number) =>
    `${Math.floor(x / WORLD_CHUNK)}_${Math.floor(z / WORLD_CHUNK)}`;
  const push = (p: PropInstance) => {
    const key = chunkKey(p.x, p.z);
    let list = chunks.get(key);
    if (!list) {
      list = [];
      chunks.set(key, list);
    }
    list.push(
      `${prefabKeys.indexOf(p.prefab) + 1},${num(p.x, 1)},${num(p.z, 1)},${num(p.yaw, 2)},${num(p.scale, 2)}`
    );
  };
  map.landmarks.forEach(push);
  map.props.forEach(push);

  const places = map.places.map((p) => {
    const info = PLACE_INFO[p.kind];
    const model = p.kind === 'bot' ? `model=${lua(`bot${cityTier(p.level)}`)},` : '';
    return `\t\t{id=${lua(p.id)},kind=${lua(p.kind)},${model}name=${lua(p.name ?? info.name)},about=${lua(info.description)},level=${p.level},x=${num(p.x, 1)},z=${num(p.z, 1)},yaw=${num(p.yaw, 3)},scale=${PLACE_SCALE[p.kind]},label=${placeLabelHeight(p, 1)},chunk=${lua(chunkKey(p.x, p.z))}},`;
  });

  const ground = map.ground.map((p) => `\t\t${row(p)},`).join('\n');
  const chunkRows = [...chunks.entries()]
    .map(([key, list]) => `\t\t[${lua(key)}] = {${list.join(',')}},`)
    .join('\n');

  return `-- Mapa do Mundo (gerado a partir de worldMapSpec.ts)
return {
	originX = ${WORLD_ROBLOX_ORIGIN_X},
	half = ${WORLD_HALF},
	cameraLimit = ${WORLD_CAMERA_LIMIT},
	chunk = ${WORLD_CHUNK},
	tile = ${WORLD_TILE},
	cityLabel = {${CITY_LABEL_HEIGHT.join(',')}},
	mistStart = ${WORLD_MIST_START},
	mistFull = ${WORLD_MIST_FULL},
	coleta = {
		porNivel = {roca=${GATHER_RULES.perLevel.roca},garimpo=${GATHER_RULES.perLevel.garimpo}},
		base = ${GATHER_RULES.workBaseSeconds},
		porNivelSegundos = ${GATHER_RULES.workPerLevelSeconds},
		viagemBase = ${GATHER_RULES.travelBaseSeconds},
		velocidade = ${GATHER_RULES.travelStudsPerSecond},
		descanso = ${GATHER_RULES.restSeconds},
		-- Equipes por nível do Castelo (posição = nível)
		equipes = {${Array.from({ length: 25 }, (_, i) => maxGatherTeams(i + 1)).join(',')}},
	},
	ataque = {
		-- Força de uma base Bot por nível (posição = nível)
		forca = {${Array.from({ length: 25 }, (_, i) => botPower(i + 1)).join(',')}},
		ouro = ${BOT_RULES.goldPerLevel},
		comida = ${BOT_RULES.foodPerLevel},
		base = ${BOT_RULES.battleBaseSeconds},
		porNivelSegundos = ${BOT_RULES.battlePerLevelSeconds},
		descanso = ${BOT_RULES.restSeconds},
	},
	regions = {${Object.entries(REGION_NAMES)
    .map(([id, name]) => `${id}=${lua(name)}`)
    .join(',')}},
	palette = {${palette.join(',')}},
	prefabKeys = {${prefabKeys.map(lua).join(',')}},
	prefabs = {
${prefabs}
	},
	ground = {
${ground}
	},
	chunks = {
${chunkRows}
	},
	places = {
${places.join('\n')}
	},
}
`;
}

export function buildWorldClientLuau(): string {
  return `-- Mapa do Mundo: botão "Mundo", câmera de cima e blocos carregados em volta dela
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local TweenService = game:GetService("TweenService")
local Workspace = game:GetService("Workspace")
local Lighting = game:GetService("Lighting")
local HttpService = game:GetService("HttpService")

local player = Players.LocalPlayer
local playerGui = player:WaitForChild("PlayerGui")
local DATA = require(ReplicatedStorage:WaitForChild("KingshotMundoDados"))
local remotes = ReplicatedStorage:WaitForChild("KingshotRemotes")
local syncState = remotes:WaitForChild("SyncState")
local requestSync = remotes:WaitForChild("RequestSync")
local villageHud = playerGui:WaitForChild("KingshotHUD")
local villageModal = villageHud:WaitForChild("ModalFullscreenBackdrop")
local visitBanner = villageHud:WaitForChild("VisitModeBanner")

local ORIGIN = Vector3.new(DATA.originX, 0, 0)
local PITCH_FROM_VERTICAL = math.rad(38)
local FOV = 46
local MIN_DIST, MAX_DIST, START_DIST = 110, 300, 205

local isOpen = false
local busy = false
local cityLevel = 1
local builtTier = 1
local cityLabel = nil
local target = Vector3.new(0, 0, 0)
local goal = Vector3.new(0, 0, 0)
local dist, goalDist = START_DIST, START_DIST

syncState.OnClientEvent:Connect(function(plots)
	local keep = plots and plots.centro
	if keep and keep.level then
		cityLevel = math.max(1, keep.level)
		if cityLabel then cityLabel.Text = tostring(cityLevel) end
	end
end)

-- Cinco versões do reino no mapa, uma a cada 5 níveis do Castelo
local function cityTier()
	return math.clamp(math.floor(cityLevel / 5) + 1, 1, 5)
end

-- ---------------------------------------------------------------- Peças

local function makePart(row, parent, offset)
	local shape = row[8]
	local part
	if shape == 1 then
		part = Instance.new("WedgePart")
	elseif shape == 4 then
		part = Instance.new("CornerWedgePart")
	else
		part = Instance.new("Part")
		if shape == 2 then
			part.Shape = Enum.PartType.Cylinder
		elseif shape == 3 then
			part.Shape = Enum.PartType.Ball
		end
	end
	part.Anchored = true
	part.CanCollide = false
	part.CanTouch = false
	part.CanQuery = false
	part.Material = row[11] == 1 and Enum.Material.Neon or Enum.Material.SmoothPlastic
	part.TopSurface = Enum.SurfaceType.Smooth
	part.BottomSurface = Enum.SurfaceType.Smooth
	part.Size = Vector3.new(row[1], row[2], row[3])
	local color = DATA.palette[row[7]]
	part.Color = Color3.new(color[1], color[2], color[3])
	local frame = CFrame.new(offset + Vector3.new(row[4], row[5], row[6]))
	if row[9] ~= 0 then frame = frame * CFrame.Angles(0, row[9], 0) end
	if row[10] ~= 0 then frame = frame * CFrame.Angles(0, 0, row[10]) end
	part.CFrame = frame
	-- Sombra só no que tem volume: pedrinhas, capim e chão ficam sem
	part.CastShadow = math.max(row[1], row[2], row[3]) > 3 and row[2] > 0.9
	if row[11] == 2 then
		part.Name = "Janela"
		part:SetAttribute("CorDia", part.Color)
	end
	part.Parent = parent
	return part
end

local prefabModels = {}
local function getPrefab(key)
	local model = prefabModels[key]
	if model then return model end
	model = Instance.new("Model")
	model.Name = key
	for _, row in ipairs(DATA.prefabs[key]) do
		makePart(row, model, Vector3.zero)
	end
	model.WorldPivot = CFrame.new()
	prefabModels[key] = model
	return model
end

local function spawnModel(key, x, z, yaw, scale, parent)
	local model = getPrefab(key):Clone()
	if scale ~= 1 then model:ScaleTo(scale) end
	model:PivotTo(CFrame.new(ORIGIN + Vector3.new(x, 0, z)) * CFrame.Angles(0, yaw, 0))
	model.Parent = parent
	return model
end

-- ---------------------------------------------------------------- Mundo

local worldFolder, scenery, placeRoot
local mistParts = {}
local placesByChunk = {}
for index, place in ipairs(DATA.places) do
	placesByChunk[place.chunk] = placesByChunk[place.chunk] or {}
	table.insert(placesByChunk[place.chunk], index)
end

local function makeOutline(parent)
	local outline = Instance.new("Highlight")
	outline.Name = "ContornoDesenho"
	outline.DepthMode = Enum.HighlightDepthMode.Occluded
	outline.FillTransparency = 1
	outline.OutlineColor = Color3.fromRGB(48, 36, 30)
	outline.OutlineTransparency = 0.15
	outline.Parent = parent
end

-- O Roblox não aceita shader: a névoa da borda são camadas transparentes em anel,
-- cada vez mais altas e fechadas para fora, e bolas de névoa que quebram a linha reta
local MIST_REACH = 1800

local function mistPart(parent, position, size, transparency, shape)
	local part = Instance.new("Part")
	part.Anchored = true
	part.CanCollide = false
	part.CanTouch = false
	part.CanQuery = false
	part.CastShadow = false
	part.Material = Enum.Material.SmoothPlastic
	if shape then part.Shape = shape end
	part.Size = size
	part.Position = ORIGIN + position
	part.Transparency = transparency
	part.Parent = parent
	table.insert(mistParts, part)
end

local function buildMist(parent)
	local start, full = DATA.mistStart, DATA.mistFull
	-- {distância do centro, altura, transparência}
	local layers = {
		{ start, 4, 0.82 },
		{ start + (full - start) * 0.25, 14, 0.74 },
		{ start + (full - start) * 0.5, 28, 0.62 },
		{ start + (full - start) * 0.75, 42, 0.45 },
		{ full, 56, 0 },
	}
	for _, layer in ipairs(layers) do
		local inner, height, transparency = layer[1], layer[2], layer[3]
		local band = MIST_REACH - inner
		local mid = inner + band / 2
		for _, side in ipairs({ -1, 1 }) do
			-- Faixas de cima e de baixo pegam os cantos; as dos lados preenchem o meio
			for _, half in ipairs({ -1, 1 }) do
				mistPart(parent, Vector3.new(half * MIST_REACH / 2, height, side * mid),
					Vector3.new(MIST_REACH, 0.2, band), transparency)
			end
			mistPart(parent, Vector3.new(side * mid, height, 0), Vector3.new(band, 0.2, inner * 2), transparency)
		end
	end
	local random = Random.new(7)
	for along = -start, start, 46 do
		for _, spot in ipairs({
			Vector3.new(along, 0, -start), Vector3.new(along, 0, start),
			Vector3.new(-start, 0, along), Vector3.new(start, 0, along),
		}) do
			local size = random:NextNumber(46, 84)
			local jitter = Vector3.new(random:NextNumber(-22, 22), random:NextNumber(-12, 2), random:NextNumber(-22, 22))
			mistPart(parent, spot + jitter, Vector3.new(size, size, size), 0.8, Enum.PartType.Ball)
		end
	end
end

local mistTint = nil
local function paintMist()
	-- Clara de dia, azul escura de noite, para nunca brilhar no escuro
	local hour = Lighting.ClockTime
	local night = hour < 6.2 or hour > 18.2
	local color = night and Color3.fromRGB(126, 138, 168) or Color3.fromRGB(228, 230, 230)
	if color == mistTint then return end
	mistTint = color
	for _, part in ipairs(mistParts) do
		part.Color = color
	end
end

local function ensureWorld()
	if worldFolder then return end
	worldFolder = Instance.new("Folder")
	worldFolder.Name = "KingshotMundo"
	local ground = Instance.new("Folder")
	ground.Name = "Chao"
	ground.Parent = worldFolder
	for _, row in ipairs(DATA.ground) do
		makePart(row, ground, ORIGIN).CastShadow = false
	end
	scenery = Instance.new("Model")
	scenery.Name = "Cenario"
	scenery.Parent = worldFolder
	makeOutline(scenery)
	placeRoot = Instance.new("Model")
	placeRoot.Name = "Lugares"
	placeRoot.Parent = worldFolder
	makeOutline(placeRoot)
	local mist = Instance.new("Folder")
	mist.Name = "Neblina"
	mist.Parent = worldFolder
	buildMist(mist)
	paintMist()
end

local function addBillboard(folder, place)
	local anchor = Instance.new("Part")
	anchor.Name = "Placa"
	anchor.Anchored = true
	anchor.CanCollide = false
	anchor.CanQuery = false
	anchor.CanTouch = false
	anchor.Transparency = 1
	anchor.Size = Vector3.new(0.2, 0.2, 0.2)
	local height = place.kind == "cidade" and DATA.cityLabel[cityTier()] or place.label
	anchor.Position = ORIGIN + Vector3.new(place.x, height, place.z)
	anchor.Parent = folder

	local isCity = place.kind == "cidade"
	local isBot = place.kind == "bot"
	local board = Instance.new("BillboardGui")
	board.Size = UDim2.fromOffset(isCity and 112 or isBot and 60 or 24, 22)
	board.AlwaysOnTop = true
	board.MaxDistance = 900
	board.LightInfluence = 0
	board.Parent = anchor

	local badge = Instance.new("TextLabel")
	badge.Size = UDim2.fromOffset(22, 22)
	badge.BackgroundColor3 = isBot and Color3.fromRGB(168, 50, 42) or Color3.fromRGB(59, 49, 36)
	badge.BorderSizePixel = 0
	badge.TextColor3 = Color3.fromRGB(251, 248, 239)
	badge.Font = Enum.Font.GothamBlack
	badge.TextSize = 12
	badge.Text = tostring(isCity and cityLevel or place.level)
	badge.Parent = board
	Instance.new("UICorner", badge).CornerRadius = UDim.new(1, 0)

	if isCity then
		cityLabel = badge
		local title = Instance.new("TextLabel")
		title.Position = UDim2.fromOffset(26, 1)
		title.Size = UDim2.fromOffset(86, 20)
		title.BackgroundColor3 = Color3.fromRGB(43, 60, 80)
		title.BorderSizePixel = 0
		title.TextColor3 = Color3.fromRGB(201, 240, 168)
		title.Font = Enum.Font.GothamBlack
		title.TextSize = 11
		title.Text = "Seu reino"
		title.Parent = board
		Instance.new("UICorner", title).CornerRadius = UDim.new(0, 6)
	elseif isBot then
		local tag = Instance.new("TextLabel")
		tag.Position = UDim2.fromOffset(26, 2)
		tag.Size = UDim2.fromOffset(34, 18)
		tag.BackgroundColor3 = Color3.fromRGB(94, 31, 26)
		tag.BorderSizePixel = 0
		tag.TextColor3 = Color3.fromRGB(255, 217, 210)
		tag.Font = Enum.Font.GothamBlack
		tag.TextSize = 11
		tag.Text = "Bot"
		tag.Parent = board
		Instance.new("UICorner", tag).CornerRadius = UDim.new(0, 6)
	end
end

local loaded = {}
local nightOn = false

local function paintWindows(root, on)
	for _, item in ipairs(root:GetDescendants()) do
		if item:IsA("BasePart") and item.Name == "Janela" then
			item.Material = on and Enum.Material.Neon or Enum.Material.SmoothPlastic
			item.Color = on and Color3.fromRGB(255, 196, 94) or item:GetAttribute("CorDia")
		end
	end
end

local function loadChunk(key)
	local props = Instance.new("Model")
	props.Name = key
	local places = Instance.new("Model")
	places.Name = key
	local flat = DATA.chunks[key]
	if flat then
		for i = 1, #flat, 5 do
			spawnModel(DATA.prefabKeys[flat[i]], flat[i + 1], flat[i + 2], flat[i + 3], flat[i + 4], props)
		end
	end
	for _, index in ipairs(placesByChunk[key] or {}) do
		local place = DATA.places[index]
		local modelKey = place.model or place.kind
		if modelKey == "cidade" then
			builtTier = cityTier()
			modelKey = "cidade" .. builtTier
		end
		spawnModel(modelKey, place.x, place.z, place.yaw, place.scale, places)
		addBillboard(places, place)
	end
	if nightOn then paintWindows(places, true) end
	props.Parent = scenery
	places.Parent = placeRoot
	loaded[key] = { props, places }
end

local function unloadChunk(key)
	local pair = loaded[key]
	if not pair then return end
	if key == "0_0" then cityLabel = nil end
	pair[1]:Destroy()
	pair[2]:Destroy()
	loaded[key] = nil
end

-- Retângulo de blocos que a câmera enxerga (ela olha para -Z)
local function visibleRange(margin)
	local cam = Workspace.CurrentCamera
	local aspect = cam and cam.ViewportSize.X / math.max(1, cam.ViewportSize.Y) or 1.8
	local halfW = dist * 0.65 * aspect + margin
	local size = DATA.chunk
	return math.floor((target.X - halfW) / size), math.floor((target.X + halfW) / size),
		math.floor((target.Z - dist * 0.9 - margin) / size), math.floor((target.Z + dist * 0.55 + margin) / size)
end

local function streamChunks(budget)
	local x0, x1, z0, z1 = visibleRange(50)
	local wanted = {}
	local centerX, centerZ = target.X / DATA.chunk - 0.5, target.Z / DATA.chunk - 0.5
	for cx = x0, x1 do
		for cz = z0, z1 do
			local key = cx .. "_" .. cz
			if not loaded[key] and (DATA.chunks[key] or placesByChunk[key]) then
				table.insert(wanted, { key = key, d = (cx - centerX) ^ 2 + (cz - centerZ) ^ 2 })
			end
		end
	end
	table.sort(wanted, function(a, b) return a.d < b.d end)
	for i = 1, math.min(budget, #wanted) do
		loadChunk(wanted[i].key)
	end
	-- Descarrega só o que saiu com folga, para não ficar criando e apagando na borda
	local ux0, ux1, uz0, uz1 = visibleRange(50 + DATA.chunk)
	local drop = {}
	for key in pairs(loaded) do
		local cx, cz = string.match(key, "^(%-?%d+)_(%-?%d+)$")
		cx, cz = tonumber(cx), tonumber(cz)
		if cx < ux0 or cx > ux1 or cz < uz0 or cz > uz1 then
			table.insert(drop, key)
		end
	end
	for _, key in ipairs(drop) do unloadChunk(key) end
end

-- ---------------------------------------------------------------- Interface

local function corner(obj, radius)
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(0, radius or 9)
	c.Parent = obj
end

local function border(obj)
	local s = Instance.new("UIStroke")
	s.Color = Color3.fromRGB(61, 52, 40)
	s.Thickness = 2
	s.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	s.Parent = obj
end

local gui = Instance.new("ScreenGui")
gui.Name = "KingshotMundoGui"
gui.ResetOnSpawn = false
gui.DisplayOrder = 5
gui.Parent = playerGui

local function makeButton(text, position, anchor, size, color)
	local btn = Instance.new("TextButton")
	btn.AnchorPoint = anchor
	btn.Position = position
	btn.Size = size
	btn.BackgroundColor3 = color
	btn.BorderSizePixel = 0
	btn.TextColor3 = Color3.fromRGB(44, 35, 24)
	btn.Font = Enum.Font.GothamBlack
	btn.TextSize = 15
	btn.Text = text
	btn.Parent = gui
	corner(btn)
	border(btn)
	return btn
end

local TAN = Color3.fromRGB(214, 201, 165)
local PARCHMENT = Color3.fromRGB(242, 237, 224)
local openBtn = makeButton("Mundo", UDim2.new(1, -12, 1, -12), Vector2.new(1, 1), UDim2.fromOffset(112, 52), TAN)
local exitBtn = makeButton("Castelo", UDim2.new(1, -12, 1, -12), Vector2.new(1, 1), UDim2.fromOffset(112, 52), TAN)
local homeBtn = makeButton("Meu reino", UDim2.new(0, 12, 1, -12), Vector2.new(0, 1), UDim2.fromOffset(108, 40), PARCHMENT)
homeBtn.TextSize = 12

local coords = Instance.new("TextLabel")
coords.AnchorPoint = Vector2.new(0.5, 1)
coords.Position = UDim2.new(0.5, 0, 1, -12)
coords.Size = UDim2.fromOffset(250, 28)
coords.BackgroundColor3 = Color3.fromRGB(59, 49, 36)
coords.BackgroundTransparency = 0.08
coords.BorderSizePixel = 0
coords.TextColor3 = Color3.fromRGB(251, 248, 239)
coords.Font = Enum.Font.GothamBold
coords.TextSize = 12
coords.Parent = gui
corner(coords, 14)

local card = Instance.new("Frame")
card.AnchorPoint = Vector2.new(1, 0)
card.Position = UDim2.new(1, -12, 0, 12)
card.Size = UDim2.fromOffset(234, 118)
card.BackgroundColor3 = PARCHMENT
card.BorderSizePixel = 0
card.Visible = false
card.Active = true
card.Parent = gui
corner(card, 11)
border(card)

local function cardText(y, height, size, font)
	local label = Instance.new("TextLabel")
	label.BackgroundTransparency = 1
	label.Position = UDim2.fromOffset(12, y)
	label.Size = UDim2.new(1, -48, 0, height)
	label.TextColor3 = Color3.fromRGB(58, 49, 36)
	label.Font = font
	label.TextSize = size
	label.TextWrapped = true
	label.TextXAlignment = Enum.TextXAlignment.Left
	label.TextYAlignment = Enum.TextYAlignment.Top
	label.Parent = card
	return label
end

local cardTitle = cardText(8, 34, 13, Enum.Font.GothamBlack)
local cardMeta = cardText(44, 16, 11, Enum.Font.GothamBold)
local cardAbout = cardText(62, 50, 11, Enum.Font.GothamMedium)
cardAbout.Size = UDim2.new(1, -24, 0, 50)

local closeBtn = Instance.new("TextButton")
closeBtn.AnchorPoint = Vector2.new(1, 0)
closeBtn.Position = UDim2.new(1, -6, 0, 6)
closeBtn.Size = UDim2.fromOffset(30, 30)
closeBtn.BackgroundColor3 = TAN
closeBtn.BorderSizePixel = 0
closeBtn.Font = Enum.Font.GothamBlack
closeBtn.TextSize = 14
closeBtn.TextColor3 = Color3.fromRGB(44, 35, 24)
closeBtn.Text = "X"
closeBtn.Parent = card
corner(closeBtn, 6)

local gatherBtn = Instance.new("TextButton")
gatherBtn.Position = UDim2.fromOffset(12, 118)
gatherBtn.Size = UDim2.new(1, -24, 0, 36)
gatherBtn.BorderSizePixel = 0
gatherBtn.Font = Enum.Font.GothamBlack
gatherBtn.TextSize = 13
gatherBtn.Visible = false
gatherBtn.Parent = card
corner(gatherBtn, 8)
border(gatherBtn)

local selectedPlace = nil
-- Criados mais abaixo; declarados aqui para refreshButtons enxergar
local resources, toast

local fadeGui = Instance.new("ScreenGui")
fadeGui.Name = "KingshotMundoTransicao"
fadeGui.ResetOnSpawn = false
fadeGui.IgnoreGuiInset = true
fadeGui.DisplayOrder = 101
pcall(function() fadeGui.ScreenInsets = Enum.ScreenInsets.None end)
fadeGui.Parent = playerGui

local fade = Instance.new("TextLabel")
fade.Size = UDim2.fromScale(1, 1)
fade.BackgroundColor3 = Color3.fromRGB(244, 247, 250)
fade.BackgroundTransparency = 1
fade.BorderSizePixel = 0
fade.TextColor3 = Color3.fromRGB(38, 45, 54)
fade.TextTransparency = 1
fade.Font = Enum.Font.GothamBlack
fade.TextSize = 18
fade.Active = true
fade.Visible = false
fade.Parent = fadeGui

local function transition(text, swap)
	if busy then return end
	busy = true
	fade.Text = text
	fade.Visible = true
	local enter = TweenService:Create(fade, TweenInfo.new(0.45, Enum.EasingStyle.Sine), { BackgroundTransparency = 0, TextTransparency = 0 })
	enter:Play()
	enter.Completed:Wait()
	local ok, err = pcall(swap)
	if not ok then warn("[Kingshot][Mundo] " .. tostring(err)) end
	task.wait(0.2)
	local leave = TweenService:Create(fade, TweenInfo.new(0.55, Enum.EasingStyle.Sine), { BackgroundTransparency = 1, TextTransparency = 1 })
	leave:Play()
	leave.Completed:Wait()
	fade.Visible = false
	busy = false
end

local function refreshButtons()
	openBtn.Visible = not isOpen and not villageModal.Visible and not visitBanner.Visible
	exitBtn.Visible = isOpen
	homeBtn.Visible = isOpen
	coords.Visible = isOpen
	if resources then resources.Visible = isOpen end
	if not isOpen then
		card.Visible = false
		if toast then toast.Visible = false end
	end
end
villageModal:GetPropertyChangedSignal("Visible"):Connect(refreshButtons)
visitBanner:GetPropertyChangedSignal("Visible"):Connect(refreshButtons)
refreshButtons()

-- ---------------------------------------------------------------- Câmera

local function clampGoal(x, z)
	local limit = DATA.cameraLimit
	return Vector3.new(math.clamp(x, -limit, limit), 0, math.clamp(z, -limit, limit))
end

local function regionAt(x, z)
	local wx, wz = math.sin(z / 95) * 45, math.sin(x / 110) * 45
	if z + wz < -250 then return DATA.regions.serra end
	if x + wx < -250 then return DATA.regions.mata end
	if x + wx > 250 then return DATA.regions.cerrado end
	if z + wz > 290 then return DATA.regions.chapada end
	return DATA.regions.campo
end

-- ---------------------------------------------------------------- Coleta

local coletaRemote = nil
task.spawn(function()
	coletaRemote = remotes:WaitForChild("ColetaPedido", 60)
end)

local placeById = {}
for _, place in ipairs(DATA.places) do
	placeById[place.id] = place
end

local coleta = { marches = {}, rest = {} }
local function readColeta()
	local raw = player:GetAttribute("Coleta")
	if not raw then return end
	local ok, value = pcall(HttpService.JSONDecode, HttpService, raw)
	if ok and typeof(value) == "table" then
		coleta = { marches = value.marches or {}, rest = value.rest or {} }
	end
end
player:GetAttributeChangedSignal("Coleta"):Connect(readColeta)
readColeta()

local function teamLimit()
	local list = DATA.coleta.equipes
	return list[math.clamp(cityLevel, 1, #list)]
end

local function clockText(seconds)
	local total = math.max(0, math.ceil(seconds))
	return string.format("%d:%02d", math.floor(total / 60), total % 60)
end

local function phaseText(march, time)
	local attack = march.kind == "bot"
	if time < march.arriveAt then return attack and "Marchando" or "Indo" end
	if time < march.leaveAt then return attack and "Atacando" or "Coletando" end
	return "Voltando"
end

local function marchAt(placeId)
	for _, march in ipairs(coleta.marches) do
		if march.placeId == placeId then return march end
	end
	return nil
end

-- Força, saque e tempo de uma base Bot (os mesmos números que o servidor usa)
local function attackText(place)
	local rules, travel = DATA.ataque, DATA.coleta
	local way = math.floor(travel.viagemBase + math.sqrt(place.x * place.x + place.z * place.z) / travel.velocidade + 0.5)
	local total = way * 2 + rules.base + place.level * rules.porNivelSegundos
	return string.format("Força deles %d · sua %d\\nSaque: %d Ouro e %d Comida · %s",
		rules.forca[place.level], player:GetAttribute("ForcaTropas") or 0,
		rules.ouro * place.level, rules.comida * place.level, clockText(total))
end

local function refreshCard()
	local place = selectedPlace
	local isBot = place ~= nil and place.kind == "bot"
	if not card.Visible or not place or not (isBot or DATA.coleta.porNivel[place.kind]) then
		gatherBtn.Visible = false
		card.Size = UDim2.fromOffset(234, 118)
		return
	end
	card.Size = UDim2.fromOffset(234, 166)
	gatherBtn.Visible = true
	if isBot then cardAbout.Text = attackText(place) end
	local time = Workspace:GetServerTimeNow()
	local march = marchAt(place.id)
	local rest = (coleta.rest[place.id] or 0) - time
	local blocked = nil
	local armyOut = false
	for _, other in ipairs(coleta.marches) do
		if other.kind == "bot" then armyOut = true end
	end
	if march then
		blocked = phaseText(march, time) .. ": volta em " .. clockText(march.returnAt - time)
	elseif rest > 0 then
		blocked = (isBot and "Se recompondo: " or "Se recuperando: ") .. clockText(rest)
	elseif isBot and armyOut then
		blocked = "Exército em outro ataque"
	elseif #coleta.marches >= teamLimit() then
		blocked = "Todas as equipes estão fora"
	elseif isBot and (player:GetAttribute("ForcaTropas") or 0) < DATA.ataque.forca[place.level] then
		blocked = "Treine mais tropas"
	end
	gatherBtn.Text = blocked or (isBot and "Atacar" or "Enviar equipe")
	gatherBtn.Active = blocked == nil
	gatherBtn.AutoButtonColor = blocked == nil
	local ready = isBot and Color3.fromRGB(216, 87, 74) or Color3.fromRGB(143, 191, 79)
	gatherBtn.BackgroundColor3 = blocked and Color3.fromRGB(216, 210, 194) or ready
	gatherBtn.TextColor3 = blocked and Color3.fromRGB(107, 99, 84) or Color3.fromRGB(34, 48, 26)
end

gatherBtn.MouseButton1Click:Connect(function()
	if coletaRemote and selectedPlace and gatherBtn.Active then
		coletaRemote:FireServer(selectedPlace.id)
	end
end)

-- Carroças da coleta, o caminho tracejado e o relógio de cada uma
local teams = {}
local teamsRoot = nil

local function createTeam(place, kind)
	if not teamsRoot then
		teamsRoot = Instance.new("Model")
		teamsRoot.Name = "Equipes"
		teamsRoot.Parent = worldFolder
		makeOutline(teamsRoot)
	end
	local dir = Vector3.new(place.x, 0, place.z).Unit
	-- Na base Bot o exército para antes das muralhas
	local team = { from = dir * 13, to = Vector3.new(place.x, 0, place.z) - dir * (kind == "bot" and 20 or 9), dir = dir }
	team.folder = Instance.new("Folder")
	team.folder.Parent = teamsRoot
	team.model = spawnModel(kind == "bot" and "tropa" or "equipe", 0, 0, 0, 1.5, team.folder)
	local length = (team.to - team.from).Magnitude
	for along = 3, length, 7 do
		local dash = Instance.new("Part")
		dash.Anchored = true
		dash.CanCollide = false
		dash.CanTouch = false
		dash.CanQuery = false
		dash.CastShadow = false
		dash.Material = Enum.Material.SmoothPlastic
		dash.Color = Color3.fromRGB(255, 242, 196)
		dash.Size = Vector3.new(0.5, 0.1, 3.5)
		local at = ORIGIN + team.from + dir * along + Vector3.new(0, 0.5, 0)
		dash.CFrame = CFrame.lookAt(at, at + dir)
		dash.Parent = team.folder
	end
	local anchor = Instance.new("Part")
	anchor.Anchored = true
	anchor.CanCollide = false
	anchor.CanQuery = false
	anchor.Transparency = 1
	anchor.Size = Vector3.new(0.2, 0.2, 0.2)
	anchor.Parent = team.folder
	local board = Instance.new("BillboardGui")
	board.Size = UDim2.fromOffset(104, 18)
	board.AlwaysOnTop = true
	board.MaxDistance = 900
	board.LightInfluence = 0
	board.Parent = anchor
	local label = Instance.new("TextLabel")
	label.Size = UDim2.fromScale(1, 1)
	label.BackgroundColor3 = Color3.fromRGB(47, 99, 184)
	label.BorderSizePixel = 0
	label.TextColor3 = Color3.fromRGB(255, 255, 255)
	label.Font = Enum.Font.GothamBlack
	label.TextSize = 11
	label.Parent = board
	Instance.new("UICorner", label).CornerRadius = UDim.new(0, 6)
	team.anchor, team.label = anchor, label
	return team
end

local function stepTeams()
	if not worldFolder then return end
	local time = Workspace:GetServerTimeNow()
	local active = {}
	for _, march in ipairs(coleta.marches) do
		local place = placeById[march.placeId]
		if place then
			local key = march.placeId .. ":" .. tostring(march.startedAt)
			active[key] = true
			local team = teams[key]
			if not team then
				team = createTeam(place, march.kind)
				teams[key] = team
			end
			local phase = phaseText(march, time)
			local progress = 1
			if phase == "Indo" then
				progress = math.clamp((time - march.startedAt) / math.max(0.1, march.arriveAt - march.startedAt), 0, 1)
			elseif phase == "Voltando" then
				progress = 1 - math.clamp((time - march.leaveAt) / math.max(0.1, march.returnAt - march.leaveAt), 0, 1)
			end
			local position = team.from:Lerp(team.to, progress)
			local yaw = math.atan2(team.dir.X, team.dir.Z)
			if phase == "Voltando" then yaw += math.pi end
			team.model:PivotTo(CFrame.new(ORIGIN + position) * CFrame.Angles(0, yaw, 0))
			team.anchor.Position = ORIGIN + position + Vector3.new(0, 11, 0)
			team.label.Text = phase .. " " .. clockText(march.returnAt - time)
		end
	end
	for key, team in pairs(teams) do
		if not active[key] then
			team.folder:Destroy()
			teams[key] = nil
		end
	end
end

-- O painel da vila fica escondido no Mundo: recursos, equipes e avisos aparecem aqui
resources = Instance.new("TextLabel")
resources.Position = UDim2.fromOffset(12, 12)
resources.Size = UDim2.fromOffset(280, 28)
resources.BackgroundColor3 = Color3.fromRGB(59, 49, 36)
resources.BackgroundTransparency = 0.08
resources.BorderSizePixel = 0
resources.TextColor3 = Color3.fromRGB(251, 248, 239)
resources.Font = Enum.Font.GothamBold
resources.TextSize = 12
resources.Visible = false
resources.Parent = gui
corner(resources, 14)

toast = Instance.new("TextLabel")
toast.AnchorPoint = Vector2.new(0.5, 0)
toast.Position = UDim2.new(0.5, 0, 0, 48)
toast.Size = UDim2.fromOffset(300, 30)
toast.BackgroundColor3 = Color3.fromRGB(242, 237, 224)
toast.BorderSizePixel = 0
toast.TextColor3 = Color3.fromRGB(58, 49, 36)
toast.Font = Enum.Font.GothamBold
toast.TextSize = 12
toast.TextWrapped = true
toast.Visible = false
toast.Parent = gui
corner(toast, 10)
border(toast)

local toastId = 0
remotes:WaitForChild("ActionNotice").OnClientEvent:Connect(function(_, message)
	if not isOpen then return end
	toastId += 1
	local id = toastId
	toast.Text = tostring(message)
	toast.Visible = true
	task.delay(3, function()
		if id == toastId then toast.Visible = false end
	end)
end)

local function refreshResources()
	local stats = player:FindFirstChild("leaderstats")
	local gold = stats and stats:FindFirstChild("Ouro")
	local food = stats and stats:FindFirstChild("Comida")
	resources.Text = string.format("Ouro %d · Comida %d · Equipes %d/%d",
		gold and gold.Value or 0, food and food.Value or 0, #coleta.marches, teamLimit())
end

local lastSlow = 0
local function step(dt)
	local cam = Workspace.CurrentCamera
	if not cam then return end
	dt = math.clamp(dt or 0.016, 0, 0.05)

	if not UserInputService:GetFocusedTextBox() then
		local right, down = 0, 0
		if UserInputService:IsKeyDown(Enum.KeyCode.D) or UserInputService:IsKeyDown(Enum.KeyCode.Right) then right += 1 end
		if UserInputService:IsKeyDown(Enum.KeyCode.A) or UserInputService:IsKeyDown(Enum.KeyCode.Left) then right -= 1 end
		if UserInputService:IsKeyDown(Enum.KeyCode.S) or UserInputService:IsKeyDown(Enum.KeyCode.Down) then down += 1 end
		if UserInputService:IsKeyDown(Enum.KeyCode.W) or UserInputService:IsKeyDown(Enum.KeyCode.Up) then down -= 1 end
		if right ~= 0 or down ~= 0 then
			goal = clampGoal(goal.X + right * 160 * dt, goal.Z + down * 160 * dt)
		end
	end

	local alpha = 1 - math.exp(-dt * 10)
	target = target:Lerp(goal, alpha)
	dist += (goalDist - dist) * alpha
	local look = ORIGIN + target
	cam.CameraType = Enum.CameraType.Scriptable
	cam.FieldOfView = FOV
	cam.CFrame = CFrame.lookAt(look + Vector3.new(0, math.cos(PITCH_FROM_VERTICAL) * dist, math.sin(PITCH_FROM_VERTICAL) * dist), look)

	-- O Castelo subiu de faixa: refaz o bloco do seu reino
	if loaded["0_0"] and builtTier ~= cityTier() then unloadChunk("0_0") end
	streamChunks(2)
	stepTeams()

	if os.clock() - lastSlow > 0.4 then
		lastSlow = os.clock()
		refreshCard()
		refreshResources()
		coords.Text = string.format("X:%d Y:%d · %s",
			math.round((target.X + DATA.half) / DATA.tile),
			math.round((target.Z + DATA.half) / DATA.tile),
			regionAt(target.X, target.Z))
		paintMist()
		-- De noite as janelas acendem; a luz do céu já é a mesma da vila
		local night = Lighting.ClockTime < 6.2 or Lighting.ClockTime > 18.2
		if night ~= nightOn then
			nightOn = night
			paintWindows(placeRoot, night)
		end
	end
end

local function openWorld()
	if isOpen or busy then return end
	transition("Saindo para o Mundo...", function()
		ensureWorld()
		isOpen = true
		player:SetAttribute("NoMundo", true)
		villageHud.Enabled = false
		target, goal = Vector3.zero, Vector3.zero
		dist, goalDist = START_DIST, START_DIST
		worldFolder.Parent = Workspace
		streamChunks(64)
		requestSync:FireServer()
		refreshButtons()
		RunService:BindToRenderStep("KingshotMundoCam", Enum.RenderPriority.Camera.Value + 2, step)
	end)
end

local function closeWorld()
	if not isOpen or busy then return end
	transition("Voltando para o Castelo...", function()
		isOpen = false
		RunService:UnbindFromRenderStep("KingshotMundoCam")
		worldFolder.Parent = nil
		villageHud.Enabled = true
		player:SetAttribute("NoMundo", false)
		refreshButtons()
	end)
end

openBtn.MouseButton1Click:Connect(openWorld)
exitBtn.MouseButton1Click:Connect(closeWorld)
closeBtn.MouseButton1Click:Connect(function() card.Visible = false end)
homeBtn.MouseButton1Click:Connect(function() goal = Vector3.zero end)

-- ---------------------------------------------------------------- Toque, mouse e roda

local function selectAt(screenPos)
	local cam = Workspace.CurrentCamera
	if not cam then return end
	local best, bestDist = nil, 44
	for key in pairs(loaded) do
		for _, index in ipairs(placesByChunk[key] or {}) do
			local place = DATA.places[index]
			local labelHeight = place.kind == "cidade" and DATA.cityLabel[cityTier()] or place.label
			for _, height in ipairs({ 3, labelHeight }) do
				local point, visible = cam:WorldToScreenPoint(ORIGIN + Vector3.new(place.x, height, place.z))
				local d = (Vector2.new(point.X, point.Y) - screenPos).Magnitude
				if visible and d < bestDist then best, bestDist = place, d end
			end
		end
	end
	if not best then
		card.Visible = false
		return
	end
	local isCity = best.kind == "cidade"
	cardTitle.Text = best.name
	cardMeta.Text = string.format("Nível %d · X:%d Y:%d",
		isCity and cityLevel or best.level,
		math.round((best.x + DATA.half) / DATA.tile),
		math.round((best.z + DATA.half) / DATA.tile))
	local per = DATA.coleta.porNivel[best.kind]
	if isCity then
		cardAbout.Text = best.about
	elseif best.kind == "bot" then
		cardAbout.Text = attackText(best)
	elseif per then
		local rules = DATA.coleta
		local travel = math.floor(rules.viagemBase + math.sqrt(best.x * best.x + best.z * best.z) / rules.velocidade + 0.5)
		local total = travel * 2 + rules.base + best.level * rules.porNivelSegundos
		cardAbout.Text = string.format("%s Carga de %d %s · %d:%02d.", best.about, per * best.level,
			best.kind == "roca" and "Comida" or "Ouro", math.floor(total / 60), total % 60)
	else
		cardAbout.Text = best.about .. " Aqui ainda não dá para atacar."
	end
	selectedPlace = best
	card.Visible = true
	refreshCard()
end

local pointers = {}
local pointerOrder = {}
local pointerCount = 0
local multiTouch = false

-- Ponto do chão (em coordenadas do Mundo) sob um ponto da tela
local function groundAt(cam, screen)
	local ray = cam:ScreenPointToRay(screen.X, screen.Y)
	if ray.Direction.Y > -0.05 then return nil end
	return ray.Origin + ray.Direction * ((ORIGIN.Y - ray.Origin.Y) / ray.Direction.Y) - ORIGIN
end

-- A câmera vai direto ao destino durante o gesto, sem suavizar
local function placeCamera(cam)
	target, dist = goal, goalDist
	local look = ORIGIN + target
	cam.CFrame = CFrame.lookAt(look + Vector3.new(0, math.cos(PITCH_FROM_VERTICAL) * dist, math.sin(PITCH_FROM_VERTICAL) * dist), look)
end

-- Dois dedos: o ponto do chão entre eles fica parado sob os dedos, sem saltar nem sair das bordas
local function pinch(cam, prevA, prevB, curA, curB)
	placeCamera(cam)
	local anchor = groundAt(cam, (prevA + prevB) / 2)
	if not anchor then return end
	local before, after = (prevA - prevB).Magnitude, (curA - curB).Magnitude
	local factor = (before > 20 and after > 20) and math.clamp(before / after, 0.75, 1.33) or 1
	local newDist = math.clamp(goalDist * factor, MIN_DIST, MAX_DIST)
	local k = newDist / goalDist
	goalDist = newDist
	goal = clampGoal(anchor.X + (goal.X - anchor.X) * k, anchor.Z + (goal.Z - anchor.Z) * k)
	placeCamera(cam)
	local under = groundAt(cam, (curA + curB) / 2)
	if under then
		goal = clampGoal(goal.X + anchor.X - under.X, goal.Z + anchor.Z - under.Z)
		placeCamera(cam)
	end
end

local function forgetPointer(key)
	if not pointers[key] then return false end
	pointers[key] = nil
	local index = table.find(pointerOrder, key)
	if index then table.remove(pointerOrder, index) end
	pointerCount -= 1
	if pointerCount <= 0 then
		pointerCount = 0
		multiTouch = false
	end
	return true
end

local function isPointer(input)
	return input.UserInputType == Enum.UserInputType.MouseButton1 or input.UserInputType == Enum.UserInputType.Touch
end

-- O mouse é um só; cada dedo tem o seu próprio InputObject
local function pointerKey(input)
	if input.UserInputType == Enum.UserInputType.Touch then return input end
	return "mouse"
end

UserInputService.InputBegan:Connect(function(input, processed)
	if not isOpen or processed or not isPointer(input) then return end
	-- Dedo que sumiu sem avisar (gesto do sistema) não pode ficar preso
	for i = #pointerOrder, 1, -1 do
		local key = pointerOrder[i]
		if typeof(key) == "Instance" and (key.UserInputState == Enum.UserInputState.End or key.UserInputState == Enum.UserInputState.Cancel) then
			forgetPointer(key)
		end
	end
	local position = Vector2.new(input.Position.X, input.Position.Y)
	local key = pointerKey(input)
	forgetPointer(key)
	pointers[key] = { start = position, last = position, moved = false }
	table.insert(pointerOrder, key)
	pointerCount += 1
	if pointerCount > 1 then multiTouch = true end
end)

UserInputService.InputChanged:Connect(function(input, processed)
	if not isOpen then return end
	if input.UserInputType == Enum.UserInputType.MouseWheel then
		if not processed then
			goalDist = math.clamp(goalDist - input.Position.Z * 18, MIN_DIST, MAX_DIST)
		end
		return
	end
	local state = pointers[pointerKey(input)]
	if not state then return end
	local position = Vector2.new(input.Position.X, input.Position.Y)
	local previous = state.last
	local delta = position - previous
	state.last = position
	if (position - state.start).Magnitude > 8 then state.moved = true end
	local cam = Workspace.CurrentCamera
	if not cam then return end
	if pointerCount >= 2 then
		local a, b = pointers[pointerOrder[1]], pointers[pointerOrder[2]]
		if a and b and (state == a or state == b) then
			pinch(cam, state == a and previous or a.last, state == b and previous or b.last, a.last, b.last)
		end
		return
	end
	if not state.moved then return end
	-- Arraste 1 para 1 com o chão, em qualquer tamanho de tela
	local perPixel = 2 * dist * math.tan(math.rad(FOV) / 2) / math.max(1, cam.ViewportSize.Y)
	goal = clampGoal(goal.X - delta.X * perPixel, goal.Z - delta.Y * perPixel / math.cos(PITCH_FROM_VERTICAL))
end)

UserInputService.InputEnded:Connect(function(input)
	if not isPointer(input) then return end
	local state = pointers[pointerKey(input)]
	if not state then return end
	local wasMulti = multiTouch
	forgetPointer(pointerKey(input))
	if isOpen and not wasMulti and not state.moved then selectAt(state.start) end
end)
`;
}
