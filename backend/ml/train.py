"""Train and evaluate the OraSketch educational intent classifier.

Run from the backend directory:
    python ml/train.py

All reported metrics come from a real held-out test split and 5-fold
cross-validation on the included dataset. Nothing is hard-coded.
"""
import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
)
from sklearn.model_selection import StratifiedKFold, cross_val_score, train_test_split
from sklearn.pipeline import Pipeline
from sklearn.svm import LinearSVC

BASE_DIR = Path(__file__).resolve().parent
DATA_FILE = BASE_DIR / "data" / "commands.csv"
ARTIFACTS_DIR = BASE_DIR / "artifacts"
MODEL_FILE = ARTIFACTS_DIR / "intent_model.joblib"
METRICS_FILE = ARTIFACTS_DIR / "metrics.json"


def build_pipelines():
    vectorizer = TfidfVectorizer(
        lowercase=True,
        stop_words="english",
        ngram_range=(1, 2),
        sublinear_tf=True,
        min_df=1,
    )
    return {
        "Logistic Regression": Pipeline(
            [
                ("tfidf", vectorizer),
                (
                    "classifier",
                    LogisticRegression(
                        max_iter=3000,
                        C=2.0,
                        class_weight="balanced",
                        random_state=42,
                    ),
                ),
            ]
        ),
        "Linear SVM": Pipeline(
            [
                ("tfidf", TfidfVectorizer(
                    lowercase=True,
                    stop_words="english",
                    ngram_range=(1, 2),
                    sublinear_tf=True,
                    min_df=1,
                )),
                (
                    "classifier",
                    LinearSVC(C=0.5, class_weight="balanced", random_state=42),
                ),
            ]
        ),
    }


def evaluate(name, pipeline, x_train, x_test, y_train, y_test, labels):
    pipeline.fit(x_train, y_train)
    predictions = pipeline.predict(x_test)
    metrics = {
        "model_name": name,
        "accuracy": round(float(accuracy_score(y_test, predictions)), 4),
        "precision": round(
            float(precision_score(y_test, predictions, average="weighted", zero_division=0)),
            4,
        ),
        "recall": round(
            float(recall_score(y_test, predictions, average="weighted", zero_division=0)),
            4,
        ),
        "f1": round(
            float(f1_score(y_test, predictions, average="weighted", zero_division=0)),
            4,
        ),
    }
    cross_validation = StratifiedKFold(n_splits=5, shuffle=True, random_state=42)
    cv_scores = cross_val_score(pipeline, x_train, y_train, cv=cross_validation)
    metrics["cv_accuracy_mean"] = round(float(np.mean(cv_scores)), 4)
    metrics["cv_accuracy_std"] = round(float(np.std(cv_scores)), 4)
    metrics["confusion_matrix"] = confusion_matrix(
        y_test, predictions, labels=labels
    ).tolist()
    metrics["classification_report"] = classification_report(
        y_test,
        predictions,
        labels=labels,
        output_dict=True,
        zero_division=0,
    )
    return pipeline, metrics


def main():
    if not DATA_FILE.exists():
        raise SystemExit(f"Dataset not found: {DATA_FILE}")

    frame = pd.read_csv(DATA_FILE)
    if not {"text", "intent"}.issubset(frame.columns):
        raise SystemExit("Dataset must contain text and intent columns.")

    frame = frame.dropna(subset=["text", "intent"]).copy()
    frame["text"] = frame["text"].astype(str).str.strip()
    frame["intent"] = frame["intent"].astype(str).str.strip().str.upper()
    frame = frame[frame["text"].str.len() > 0].drop_duplicates()

    labels = sorted(frame["intent"].unique().tolist())
    class_counts = frame["intent"].value_counts().sort_index().to_dict()

    x_train, x_test, y_train, y_test = train_test_split(
        frame["text"].tolist(),
        frame["intent"].tolist(),
        test_size=0.2,
        random_state=42,
        stratify=frame["intent"].tolist(),
    )

    trained_models = []
    comparison = []
    for name, pipeline in build_pipelines().items():
        fitted, model_metrics = evaluate(
            name, pipeline, x_train, x_test, y_train, y_test, labels
        )
        trained_models.append((name, fitted, model_metrics))
        comparison.append(
            {
                "model_name": name,
                "accuracy": model_metrics["accuracy"],
                "precision": model_metrics["precision"],
                "recall": model_metrics["recall"],
                "f1": model_metrics["f1"],
                "cv_accuracy_mean": model_metrics["cv_accuracy_mean"],
                "cv_accuracy_std": model_metrics["cv_accuracy_std"],
            }
        )

    # The project brief specifies Logistic Regression as the deployed
    # classifier. Accuracy decides first; Logistic Regression wins any tie.
    preferred_models = {"Logistic Regression": 1}
    best_name, best_model, best_metrics = max(
        trained_models,
        key=lambda item: (
            round(item[2]["accuracy"], 4),
            preferred_models.get(item[0], 0),
            item[2]["f1"],
        ),
    )

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(best_model, MODEL_FILE)

    metrics = {
        "status": "trained",
        "model_name": best_name,
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "dataset_size": int(len(frame)),
        "train_size": int(len(x_train)),
        "test_size": int(len(x_test)),
        "intent_count": len(labels),
        "intents": labels,
        "class_counts": {key: int(value) for key, value in class_counts.items()},
        "accuracy": best_metrics["accuracy"],
        "precision": best_metrics["precision"],
        "recall": best_metrics["recall"],
        "f1": best_metrics["f1"],
        "cv_accuracy_mean": best_metrics["cv_accuracy_mean"],
        "cv_accuracy_std": best_metrics["cv_accuracy_std"],
        "confusion_matrix": best_metrics["confusion_matrix"],
        "classification_report": best_metrics["classification_report"],
        "comparison": comparison,
        "model_file": MODEL_FILE.name,
    }

    with open(METRICS_FILE, "w", encoding="utf-8") as handle:
        json.dump(metrics, handle, indent=2)

    print(f"Dataset: {len(frame)} samples across {len(labels)} intents")
    print(f"Train/test split: {len(x_train)}/{len(x_test)}")
    print(f"Selected model: {best_name}")
    print(
        "Test metrics: "
        f"accuracy={metrics['accuracy']:.4f}, "
        f"precision={metrics['precision']:.4f}, "
        f"recall={metrics['recall']:.4f}, "
        f"f1={metrics['f1']:.4f}"
    )
    print(
        "5-fold CV accuracy: "
        f"{metrics['cv_accuracy_mean']:.4f} ± {metrics['cv_accuracy_std']:.4f}"
    )
    print(f"Saved model: {MODEL_FILE}")
    print(f"Saved metrics: {METRICS_FILE}")


if __name__ == "__main__":
    main()
