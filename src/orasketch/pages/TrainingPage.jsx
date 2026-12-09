import { useEffect, useState } from 'react'
import {
  BarChart3,
  Brain,
  CheckCircle2,
  Database,
  Loader2,
  RefreshCw,
  Target,
} from 'lucide-react'
import { getModelInfo, trainModel } from '../services/api'

function percent(value) {
  return typeof value === 'number' ? `${(value * 100).toFixed(2)}%` : '—'
}

function formatDate(value) {
  if (!value) return 'Not trained'
  try {
    return new Date(value).toLocaleString([], {
      dateStyle: 'medium',
      timeStyle: 'short',
    })
  } catch {
    return value
  }
}

export default function TrainingPage() {
  const [info, setInfo] = useState(null)
  const [loading, setLoading] = useState(true)
  const [training, setTraining] = useState(false)
  const [error, setError] = useState('')

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      setInfo(await getModelInfo())
    } catch (loadError) {
      setError(loadError.message)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const handleTrain = async () => {
    setTraining(true)
    setError('')
    try {
      const result = await trainModel()
      setInfo(result)
    } catch (trainError) {
      setError(trainError.message)
    } finally {
      setTraining(false)
    }
  }

  const trained = info?.status === 'trained'
  const intents = info?.intents || []
  const matrix = info?.confusion_matrix || []
  const report = info?.classification_report || {}
  const maxCell = Math.max(1, ...matrix.flat())

  return (
    <div className="os-page">
      <header className="os-page-header">
        <div>
          <span className="os-eyebrow">
            <Brain size={13} /> Custom ML model
          </span>
          <h1>Model training</h1>
          <p>
            TF-IDF intent classification trained on OraSketch teaching commands.
            Every metric below comes from the real evaluation run.
          </p>
        </div>
        <button
          type="button"
          className="os-btn os-btn-primary"
          onClick={handleTrain}
          disabled={training}
        >
          {training ? <Loader2 size={16} className="spin" /> : <RefreshCw size={16} />}
          {training ? 'Training model...' : 'Train / retrain model'}
        </button>
      </header>

      {error && <div className="os-page-alert">{error}</div>}

      {loading ? (
        <div className="os-loading-panel">
          <Loader2 size={22} className="spin" />
          <span>Loading real evaluation metrics...</span>
        </div>
      ) : !trained ? (
        <div className="os-empty-panel large">
          <Brain size={28} />
          <strong>Model is not trained yet</strong>
          <span>
            Run the training pipeline to generate the model and real metrics.
          </span>
          <button type="button" className="os-btn os-btn-primary" onClick={handleTrain}>
            <RefreshCw size={16} /> Train now
          </button>
        </div>
      ) : (
        <>
          <section className="os-training-summary">
            <div className="os-training-status">
              <span className="os-status-pill live">
                <CheckCircle2 size={14} /> Trained
              </span>
              <div>
                <strong>{info.model_name}</strong>
                <span>Trained {formatDate(info.trained_at)}</span>
              </div>
            </div>
            <div className="os-training-meta">
              <div>
                <span>Dataset</span>
                <strong>{info.dataset_size} samples</strong>
              </div>
              <div>
                <span>Train / test</span>
                <strong>
                  {info.train_size} / {info.test_size}
                </strong>
              </div>
              <div>
                <span>Intent classes</span>
                <strong>{info.intent_count}</strong>
              </div>
              <div>
                <span>5-fold CV</span>
                <strong>
                  {percent(info.cv_accuracy_mean)}
                  {typeof info.cv_accuracy_std === 'number' &&
                    ` ± ${(info.cv_accuracy_std * 100).toFixed(2)}%`}
                </strong>
              </div>
            </div>
          </section>

          <section className="os-metric-grid">
            {[
              { label: 'Accuracy', value: info.accuracy, icon: Target },
              { label: 'Precision', value: info.precision, icon: BarChart3 },
              { label: 'Recall', value: info.recall, icon: Database },
              { label: 'F1 score', value: info.f1, icon: Brain },
            ].map((metric) => {
              const Icon = metric.icon
              return (
                <div className="os-metric-card" key={metric.label}>
                  <div className="os-metric-card-head">
                    <span>{metric.label}</span>
                    <Icon size={18} />
                  </div>
                  <strong>{percent(metric.value)}</strong>
                  <div className="os-metric-bar">
                    <span style={{ width: `${Math.max(0, metric.value * 100)}%` }} />
                  </div>
                  <small>Held-out test split</small>
                </div>
              )
            })}
          </section>

          <section className="os-panel">
            <div className="os-panel-head">
              <div>
                <span className="os-card-label">Dataset distribution</span>
                <h2>Commands per intent</h2>
              </div>
              <span className="os-muted-small">{info.dataset_size} total rows</span>
            </div>
            <div className="os-class-count-grid">
              {Object.entries(info.class_counts || {}).map(([intent, count]) => (
                <div key={intent}>
                  <span>{intent.replaceAll('_', ' ')}</span>
                  <strong>{count}</strong>
                </div>
              ))}
            </div>
          </section>

          <section className="os-panel">
            <div className="os-panel-head">
              <div>
                <span className="os-card-label">Candidate comparison</span>
                <h2>Model selection</h2>
              </div>
            </div>
            <div className="os-table-wrap">
              <table className="os-data-table">
                <thead>
                  <tr>
                    <th>Model</th>
                    <th>Accuracy</th>
                    <th>Precision</th>
                    <th>Recall</th>
                    <th>F1</th>
                    <th>CV mean</th>
                  </tr>
                </thead>
                <tbody>
                  {(info.comparison || []).map((row) => (
                    <tr
                      key={row.model_name}
                      className={row.model_name === info.model_name ? 'selected' : ''}
                    >
                      <td>
                        {row.model_name}
                        {row.model_name === info.model_name && (
                          <span className="os-table-badge">Selected</span>
                        )}
                      </td>
                      <td>{percent(row.accuracy)}</td>
                      <td>{percent(row.precision)}</td>
                      <td>{percent(row.recall)}</td>
                      <td>{percent(row.f1)}</td>
                      <td>{percent(row.cv_accuracy_mean)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="os-panel">
            <div className="os-panel-head">
              <div>
                <span className="os-card-label">Evaluation detail</span>
                <h2>Confusion matrix</h2>
              </div>
              <span className="os-muted-small">Rows = actual, columns = predicted</span>
            </div>
            <div className="os-table-wrap">
              <table className="os-confusion-table">
                <thead>
                  <tr>
                    <th />
                    {intents.map((intent) => (
                      <th key={intent} title={intent}>
                        {intent.replaceAll('_', ' ').slice(0, 10)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {matrix.map((row, rowIndex) => (
                    <tr key={intents[rowIndex]}>
                      <th title={intents[rowIndex]}>
                        {intents[rowIndex].replaceAll('_', ' ')}
                      </th>
                      {row.map((value, columnIndex) => (
                        <td
                          key={`${rowIndex}-${columnIndex}`}
                          style={{
                            background:
                              value > 0
                                ? `rgba(139, 92, 246, ${0.12 + (value / maxCell) * 0.55})`
                                : 'transparent',
                          }}
                          className={rowIndex === columnIndex && value > 0 ? 'diagonal' : ''}
                        >
                          {value}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="os-panel">
            <div className="os-panel-head">
              <div>
                <span className="os-card-label">Per-intent evaluation</span>
                <h2>Classification report</h2>
              </div>
            </div>
            <div className="os-table-wrap">
              <table className="os-data-table">
                <thead>
                  <tr>
                    <th>Intent</th>
                    <th>Precision</th>
                    <th>Recall</th>
                    <th>F1</th>
                    <th>Support</th>
                  </tr>
                </thead>
                <tbody>
                  {intents.map((intent) => {
                    const row = report[intent] || {}
                    return (
                      <tr key={intent}>
                        <td>{intent.replaceAll('_', ' ')}</td>
                        <td>{percent(row.precision)}</td>
                        <td>{percent(row.recall)}</td>
                        <td>{percent(row['f1-score'])}</td>
                        <td>{row.support ?? '—'}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  )
}
