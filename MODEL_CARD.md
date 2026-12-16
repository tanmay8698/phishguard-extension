# PhishGuard URL classifier model card

## Summary

- **Model:** standardized logistic regression over 28 lexical URL features.
- **Input:** the URL string only. The model does not receive page text, passwords, or form data.
- **Label convention:** dataset label `0` is phishing; label `1` is legitimate.
- **Training data:** UCI PhiUSIIL Phishing URL Dataset, 235,795 records. Dataset page: https://archive.ics.uci.edu/dataset/967/phiusil%2Bphishing%2Burl%2Bdataset
- **Attribution:** Prasad, A. & Chandra, S. (2024), “PhiUSIIL: A diverse security profile empowered phishing URL detection framework based on similarity index and incremental learning,” DOI: https://doi.org/10.1016/j.cose.2023.103545. Dataset license: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Training implementation:** `service/train_model.mjs`; parameters are in `service/model.json`.

## Evaluation

The training script groups rows by normalized hostname hash, assigning one in five hash buckets to the holdout set. It does not use a random row split. The reported run used 188,869 training URLs and 46,926 holdout URLs.

| Metric | Holdout result |
| --- | ---: |
| Accuracy | 97.82% |
| Precision | 98.38% |
| Recall | 96.49% |
| F1 | 97.43% |
| False positive rate | 1.18% |

These are benchmark results from this dataset and split. They are not production performance claims. The evaluation is not time-based or cross-dataset, and the source dataset includes information collected from a prior period. A current, independently collected test set and manual false-positive review are needed before making effectiveness claims or enabling hard blocking.

## Intended use and limitations

Use as one signal in a warning system, alongside reputation checks and transparent URL heuristics. Do not treat the model as proof that a page is malicious or safe. It only analyzes URL strings, may miss new attacks, and may learn dataset-specific patterns. Because URL path text can produce false positives (for example, `/privacy-policy`), model-only results are capped at medium risk. The full-page warning requires corroborating local warning signs or a confirmed threat-list match. PhishGuard's present response is a warning that users can dismiss; it does not hard-block navigation.
