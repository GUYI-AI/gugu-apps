const gugu = window.gugu
const endpoint = document.querySelector('#endpoint')
const model = document.querySelector('#model')
const key = document.querySelector('#key')
const status = document.querySelector('#status')
const saveButton = document.querySelector('#save')
const clearButton = document.querySelector('#remove')
const settingsPath = 'model-settings.json'
const legacyPath = 'model-key.txt'
const defaults = {baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini', key: ''}
let saved = defaults

function showSettings() {
    endpoint.value = saved.baseUrl
    model.value = saved.model
    key.value = ''
    status.textContent = saved.key ? '已配置模型端点和密钥' : '尚未配置模型密钥'
}

async function load() {
    const config = await gugu.readData(settingsPath)
    saved = config ? {...defaults, ...JSON.parse(config)} : {...defaults, key: (await gugu.readData(legacyPath))?.trim() || ''}
    showSettings()
}

async function save(next) {
    saveButton.disabled = true
    clearButton.disabled = true
    try {
        await gugu.writeData(settingsPath, JSON.stringify(next))
        saved = next
        showSettings()
        if (!next.key) await gugu.writeData(legacyPath, '')
    } catch {
        status.textContent = '无法保存全部模型设置，请重试。'
    } finally {
        saveButton.disabled = false
        clearButton.disabled = false
    }
}

document.querySelector('form').addEventListener('submit', event => {
    event.preventDefault()
    const baseUrl = endpoint.value.trim().replace(/\/+$/, '')
    const url = new URL(baseUrl)
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    if (!url.hostname || url.username || url.password || url.search || url.hash
        || !(url.protocol === 'https:' || (url.protocol === 'http:' && loopback))) {
        status.textContent = '请填写 HTTPS 地址。本机回环端点可以使用 HTTP。'
        return
    }
    const modelName = model.value.trim()
    const secret = key.value.trim()
    if (!modelName || (!secret && (baseUrl !== saved.baseUrl || !saved.key))) {
        status.textContent = '请填写模型 ID 和该端点的 API 密钥。'
        return
    }
    void save({baseUrl, model: modelName, key: secret || saved.key})
})

clearButton.addEventListener('click', () => void save({...saved, key: ''}))
void load().catch(() => { status.textContent = '无法读取模型设置。' }).finally(() => {
    saveButton.disabled = false
    clearButton.disabled = false
})
