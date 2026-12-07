var express = require("express");
var cors = require("cors");
var path = require("path");
require("dotenv").config({ path: "./config.env" });

const { MongoClient, ObjectId } = require("mongodb");

const uri = process.env.MONGODB_PREFIX +
  process.env.MONGODB_USERNAME + ":" +
  process.env.MONGODB_PASSWORD +
  process.env.MONGODB_URL;

const client = new MongoClient(uri);
const db = client.db("after-school");

var app = express();
app.use(cors());
app.use(express.json());

app.use(function (request, response, next) {
  var time = new Date().toISOString();
  console.log("[" + time + "] " + request.method + " " + request.url);

  if (request.method === "POST" || request.method === "PUT") {
    console.log("   body: " + JSON.stringify(request.body));
  }

  response.on("finish", function () {
    console.log("   status: " + response.statusCode);
  });

  next();
});

var imagesFolder = path.join(__dirname, "staticFiles", "images");
app.use("/images", express.static(imagesFolder));

app.use("/images", function (request, response) {
  response.status(404).send("Error: image not found");
});

app.get("/", function (request, response) {
  response.send("After school API is running. Try /lessons");
});

app.get("/lessons", async function (request, response) {
  try {
    var lessons = await db.collection("lesson").find({}).toArray();
    response.json(lessons);
  } catch (error) {
    console.log("   error: " + error.message);
    response.status(500).json({ error: "Could not get the lessons" });
  }
});

app.get("/lessons/:id", async function (request, response) {
  try {
    var lesson = await db.collection("lesson").findOne({ _id: new ObjectId(request.params.id) });

    if (lesson === null) {
      response.status(404).json({ error: "Lesson not found" });
    } else {
      response.json(lesson);
    }
  } catch (error) {
    console.log("   error: " + error.message);
    response.status(400).json({ error: "Could not get the lesson (is the id correct?)" });
  }
});

app.put("/lessons/:id", async function (request, response) {
  try {
    var query = { _id: new ObjectId(request.params.id) };
    var updates = { $set: request.body };

    var result = await db.collection("lesson").updateOne(query, updates);

    if (result.matchedCount === 0) {
      response.status(404).json({ error: "Lesson not found" });
    } else {
      response.json({ message: "Lesson updated" });
    }
  } catch (error) {
    console.log("   error: " + error.message);
    response.status(400).json({ error: "Could not update the lesson (is the id correct?)" });
  }
});

app.post("/orders", async function (request, response) {
  try {
    var order = request.body;
    var result = await db.collection("order").insertOne(order);
    response.json({ message: "Order saved", orderId: result.insertedId });
  } catch (error) {
    console.log("   error: " + error.message);
    response.status(500).json({ error: "Could not save the order" });
  }
});

app.get("/orders", async function (request, response) {
  try {
    var orders = await db.collection("order").find({}).toArray();
    response.json(orders);
  } catch (error) {
    console.log("   error: " + error.message);
    response.status(500).json({ error: "Could not get the orders" });
  }
});

app.get("/search", async function (request, response) {
  try {
    var searchText = "";
    if (request.query.q) {
      searchText = request.query.q.toLowerCase();
    }

    var allLessons = await db.collection("lesson").find({}).toArray();
    var results = [];

    for (var i = 0; i < allLessons.length; i++) {
      var lesson = allLessons[i];

      var topic = String(lesson.topic).toLowerCase();
      var location = String(lesson.location).toLowerCase();
      var price = String(lesson.price);
      var space = String(lesson.space);

      if (topic.includes(searchText)) {
        results.push(lesson);
      } else if (location.includes(searchText)) {
        results.push(lesson);
      } else if (price.includes(searchText)) {
        results.push(lesson);
      } else if (space.includes(searchText)) {
        results.push(lesson);
      }
    }

    response.json(results);
  } catch (error) {
    console.log("   error: " + error.message);
    response.status(500).json({ error: "Search failed" });
  }
});

app.get("/teachers", async function (request, response) {
  try {
    var teachers = await db.collection("teacher").find({}).toArray();
    response.json(teachers);
  } catch (error) {
    console.log("   error: " + error.message);
    response.status(500).json({ error: "Could not get the teachers" });
  }
});

app.get("/teachers/:id/lessons", async function (request, response) {
  try {
    var teacher = await db.collection("teacher").findOne({ _id: new ObjectId(request.params.id) });

    if (teacher === null) {
      response.status(404).json({ error: "Teacher not found" });
      return;
    }

    var lessons = [];
    for (var i = 0; i < teacher.lessonIDs.length; i++) {
      var lesson = await db.collection("lesson").findOne({ _id: new ObjectId(teacher.lessonIDs[i]) });
      if (lesson !== null) {
        lessons.push(lesson);
      }
    }

    response.json(lessons);
  } catch (error) {
    console.log("   error: " + error.message);
    response.status(400).json({ error: "Could not get the teacher's lessons (is the id correct?)" });
  }
});

app.get("/enrolment/:lessonid", async function (request, response) {
  try {
    var lessonId = request.params.lessonid;
    var orders = await db.collection("order").find({}).toArray();
    var count = 0;

    for (var i = 0; i < orders.length; i++) {
      var ids = orders[i].lessonIDs;
      if (ids) {
        for (var j = 0; j < ids.length; j++) {
          if (String(ids[j]) === lessonId) {
            count = count + 1;
          }
        }
      }
    }

    response.json({ lessonID: lessonId, enrolment: count });
  } catch (error) {
    console.log("   error: " + error.message);
    response.status(500).json({ error: "Could not count the enrolment" });
  }
});

app.use(function (request, response) {
  response.status(404).json({ error: "Route not found" });
});

var port = process.env.PORT || 3000;

client.connect()
  .then(function () {
    console.log("Connected to MongoDB Atlas");
    app.listen(port, function () {
      console.log("Server started on port " + port);
    });
  })
  .catch(function (error) {
    console.log("Could not connect to MongoDB: " + error.message);
  });
