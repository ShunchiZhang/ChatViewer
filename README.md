# LM Chat Viewer

```bash
pip install flask
python app.py
# visit http://localhost:4242
```

## Data Format

```json
{
  "name": "experiment_name",
  "model_name_or_path": "model_name_or_path",
  "dataset_name_or_path": "dataset_name_or_path",
  "gen_kwargs": {
    "temperature": 0.0,
    "top_p": 1.0,
    "max_tokens": 512
  },
  "cases": [
    {
      "id": "case_id",
      "prompt": "text prompt with <image> tags",
      "images": ["./img/image1.jpg", "./img/image2.jpg"],
      "label": "ground truth label",
      "think": "reasoning content",
      "answer": "final answer"
    }
  ]
}
```
