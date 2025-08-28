import json
from pathlib import Path

from flask import Flask, jsonify, render_template, request, send_from_directory

app = Flask(__name__, template_folder="./web", static_folder="./web")


@app.route("/")
def index():
    return render_template("index.html")


@app.route("/api/files")
def get_files():
    json_files = []

    for json_file in Path("./data").glob("**/*.json"):
        with json_file.open() as f:
            data = json.load(f)
        json_files.append(
            {
                "path": str(json_file),
                "name": json_file.name,
                "data": data,
            }
        )
    return jsonify([{"name": f["name"], "path": f["path"]} for f in json_files])


@app.route("/api/file/<path:file_path>")
def get_file_data(file_path):
    with Path(file_path).open() as f:
        data = json.load(f)
    return jsonify(data)


@app.route("/web/<path:filename>")
def serve_web_files(filename):
    return send_from_directory("./web", filename)


@app.route("/images/<path:image_name>")
def serve_image(image_name):
    return send_from_directory("./img", image_name)


@app.route("/api/favorites", methods=["GET"])
def get_favorites():
    with open("favorites.json", "r") as f:
        favorites = json.load(f)
    return jsonify(favorites)


@app.route("/api/favorites", methods=["POST"])
def save_favorites():
    favorites = request.get_json()
    with open("favorites.json", "w") as f:
        json.dump(favorites, f, indent=2)
    return jsonify({"success": True})


if __name__ == "__main__":
    app.run(debug=True, host="0.0.0.0", port=4242)
