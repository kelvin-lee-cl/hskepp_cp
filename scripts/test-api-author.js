const http = require("http");
const data = JSON.stringify({
  type: "box",
  x: 1,
  y: 1,
  w: 40,
  h: 40,
  note: "hello",
  author: "Kelvin",
  sectionId: "cl-01",
});
const req = http.request(
  {
    hostname: "localhost",
    port: 3847,
    path: "/api/annotations",
    method: "POST",
    headers: { "Content-Type": "application/json", "Content-Length": data.length },
  },
  (res) => {
    let body = "";
    res.on("data", (c) => (body += c));
    res.on("end", () => console.log(res.statusCode, body));
  }
);
req.on("error", (e) => console.error(e.message));
req.write(data);
req.end();