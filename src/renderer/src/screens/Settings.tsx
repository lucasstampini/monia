import { CheckCircle2, ExternalLink } from 'lucide-react'
import { useState } from 'react'
import type { AiConnectionStatus, AiProviderName, Settings, SettingsInput } from '@shared/types'
import { Button, Select, TextField, textAreaClassName } from '../components/controls'
import { GroupedRow, GroupedSection } from '../components/GroupedList'
import { Toolbar } from '../components/Toolbar'
import { errorMessage } from '../lib/useAsync'

/** Indicador de segredo salvo. O valor em si nunca volta do main. */
function SecretStatus({ configured }: { configured: boolean }) {
  return configured ? (
    <span className="inline-flex h-6 items-center gap-1 rounded-full bg-income-tint px-2.5 text-xs font-bold text-income">
      <CheckCircle2 size={13} strokeWidth={2.2} aria-hidden /> Salvo
    </span>
  ) : null
}

export function SettingsScreen({ settings, onSaved }: { settings: Settings; onSaved: () => void }) {
  const [clientId, setClientId] = useState('')
  const [clientSecret, setClientSecret] = useState('')
  const [itemIds, setItemIds] = useState(settings.pluggyItemIds.join('\n'))
  const [aiProvider, setAiProvider] = useState<AiProviderName>(settings.aiProvider)
  const [aiModel, setAiModel] = useState(settings.aiModel)
  const [ollamaUrl, setOllamaUrl] = useState(settings.ollamaUrl)
  const [geminiKey, setGeminiKey] = useState('')
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null)
  const [saving, setSaving] = useState(false)
  const [connection, setConnection] = useState<AiConnectionStatus | null>(null)
  const [testing, setTesting] = useState(false)

  /** Testa com o que está no formulário, mesmo antes de salvar. */
  async function testAi() {
    setTesting(true)
    setConnection(null)
    try {
      const input: SettingsInput = { aiProvider, aiModel, ollamaUrl }
      if (geminiKey) input.geminiApiKey = geminiKey
      setConnection(await window.api.testAiConnection(input))
    } catch (error) {
      setConnection({ ok: false, message: errorMessage(error) })
    } finally {
      setTesting(false)
    }
  }

  async function save() {
    const input: SettingsInput = {
      pluggyItemIds: itemIds.split(/[\s,]+/).filter(Boolean),
      aiProvider,
      aiModel,
      ollamaUrl
    }
    // Campos de segredo vazios significam "não alterar".
    if (clientId) input.pluggyClientId = clientId
    if (clientSecret) input.pluggyClientSecret = clientSecret
    if (geminiKey) input.geminiApiKey = geminiKey

    setSaving(true)
    try {
      await window.api.saveSettings(input)
      setClientId('')
      setClientSecret('')
      setGeminiKey('')
      setStatus({ ok: true, text: 'Configurações salvas.' })
      onSaved()
    } catch (error) {
      setStatus({ ok: false, text: errorMessage(error) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <Toolbar eyebrow="Credenciais cifradas pelo sistema, dados só neste computador" title="Configurações">
        {status && (
          <span
            role="status"
            className={`inline-flex h-7 items-center gap-1.5 rounded-full px-3 text-sm font-semibold ${status.ok ? 'bg-income-tint text-income' : 'bg-expense-tint text-expense-ink'}`}
          >
            {status.ok && <CheckCircle2 size={14} strokeWidth={2} aria-hidden />}
            {status.text}
          </span>
        )}
        <Button variant="primary" onClick={() => void save()} disabled={saving}>
          {saving ? 'Salvando…' : 'Salvar'}
        </Button>
      </Toolbar>

      <div className="flex-1 overflow-y-auto bg-grouped-bg px-8 pb-10 pt-4">
        <form
          className="max-w-[700px]"
          onSubmit={(event) => {
            event.preventDefault()
            void save()
          }}
        >
          <GroupedSection
            title="Open Finance (Meu Pluggy)"
            footer={
              <>
                Crie as credenciais em dashboard.pluggy.ai e conecte seus bancos em meu.pluggy.ai. Cada conexão tem um
                Item ID. As credenciais ficam cifradas pelo sistema e nunca saem do processo principal.{' '}
                <a href="https://meu.pluggy.ai" target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 font-semibold text-accent-ink underline-offset-2 hover:underline">
                  Abrir Meu Pluggy <ExternalLink size={11} />
                </a>
              </>
            }
          >
            <GroupedRow label="Client ID">
              <SecretStatus configured={settings.pluggyConfigured} />
              <TextField
                className="w-72"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder={settings.pluggyConfigured ? 'Manter atual' : 'Cole aqui'}
                autoComplete="off"
              />
            </GroupedRow>
            <GroupedRow label="Client Secret">
              <TextField
                className="w-72"
                type="password"
                value={clientSecret}
                onChange={(e) => setClientSecret(e.target.value)}
                placeholder={settings.pluggyConfigured ? 'Manter atual' : 'Cole aqui'}
                autoComplete="off"
              />
            </GroupedRow>
            <GroupedRow label="Item IDs" detail="Um por linha">
              <textarea
                className={textAreaClassName('h-20 w-72 resize-none')}
                value={itemIds}
                onChange={(e) => setItemIds(e.target.value)}
                placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
              />
            </GroupedRow>
          </GroupedSection>

          <GroupedSection
            title="IA"
            footer="Na categorização, a IA só recebe descrição limpa, valor e data, e só no que as regras não resolveram. No panorama e nos investimentos, só recebe totais e médias. Nunca nome, documento, conta ou cartão. No Ollama, modelos de 7B a 8B costumam acertar mais em português que o padrão de 3B, se couberem na memória da sua placa."
          >
            <GroupedRow label="Provedor">
              <Select
                value={aiProvider}
                onChange={(e) => {
                  setAiProvider(e.target.value as AiProviderName)
                  setConnection(null)
                }}
              >
                <option value="none">Desativada</option>
                <option value="ollama">Ollama (local)</option>
                <option value="gemini">Gemini</option>
              </Select>
            </GroupedRow>
            {aiProvider !== 'none' && (
              <GroupedRow label="Modelo" detail="Deixe vazio para usar o padrão">
                <TextField
                  className="w-72"
                  value={aiModel}
                  onChange={(e) => setAiModel(e.target.value)}
                  placeholder={aiProvider === 'ollama' ? 'llama3.2' : 'gemini-flash-latest'}
                  list={aiProvider === 'ollama' && connection?.models?.length ? 'ollama-models' : undefined}
                />
                {aiProvider === 'ollama' && connection?.models && (
                  <datalist id="ollama-models">
                    {connection.models.map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                )}
              </GroupedRow>
            )}
            {aiProvider === 'ollama' && (
              <GroupedRow label="Endereço do Ollama">
                <TextField className="w-72" value={ollamaUrl} onChange={(e) => setOllamaUrl(e.target.value)} />
              </GroupedRow>
            )}
            {aiProvider === 'gemini' && (
              <GroupedRow label="Chave da API">
                <SecretStatus configured={settings.geminiKeyConfigured} />
                <TextField
                  className="w-72"
                  type="password"
                  value={geminiKey}
                  onChange={(e) => setGeminiKey(e.target.value)}
                  placeholder={settings.geminiKeyConfigured ? 'Manter atual' : 'Cole aqui'}
                  autoComplete="off"
                />
              </GroupedRow>
            )}
            {aiProvider !== 'none' && (
              <GroupedRow
                label="Conexão"
                detail={connection ? undefined : 'Confere se a IA está pronta, sem gerar nada'}
              >
                {connection && (
                  <span
                    role="status"
                    className={`max-w-72 text-sm leading-5 ${connection.ok ? 'text-income' : 'text-expense'}`}
                  >
                    {connection.message}
                  </span>
                )}
                <Button size="small" onClick={() => void testAi()} disabled={testing}>
                  {testing ? 'Testando…' : 'Testar conexão'}
                </Button>
              </GroupedRow>
            )}
          </GroupedSection>
          <button type="submit" hidden />
        </form>
      </div>
    </>
  )
}
