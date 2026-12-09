const express = require("express");
require("dotenv").config();

const http = require("http");
const path = require("path");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const swaggerUi = require("swagger-ui-express");
const swaggerJsdoc = require("swagger-jsdoc");

const { Server } = require("socket.io");

const PORT = process.env.PORT || 3000;


// Routes
const userRouter = require("./routes/userRouter");
const landLordRouter = require("./routes/landLordKyc");
const adminRouter = require("./routes/admin");
const agencyRouter = require("./routes/jobAgency");
const hrRouter = require("./routes/employerKyc");
const artisanRouter = require("./routes/artisanKyc");
const inspectionRouter = require("./routes/inspection");
const savedRouter = require("./routes/savedProperty");
const notificationRouter = require("./routes/notification");
const chatRouter = require("./routes/chat")
const rentalRouter = require("./routes/rental")


// Database + Services
const { sequelize } = require("./models");
const redisClient = require("./config/redis");


// Socket
const { initializeSocket } = require("./socket/socket");


// App setup
const app = express();

const server = http.createServer(app);


// Socket.IO setup
const io = new Server(server, {
    cors: {
        origin: "*"
    }
});


initializeSocket(io);


// Middlewares
app.use(express.json());
app.use(cookieParser());

app.use(
    cors({
        origin: "*"
    })
);


// Swagger

const swaggerDefinition = {
    openapi: "3.0.0",

    info: {
        title: "Ridify API",
        version: "1.0.0",
        description: "Ridify REST API Documentation"
    },

    servers: [
        {
            url: "https://ridify-p1jl.onrender.com",
            description: "Production server"
        },
        {
            url: "http://localhost:5599",
            description: "Development server"
        }
    ],

    components: {
        securitySchemes: {

            bearerAuth: {
                type: "http",
                scheme: "bearer",
                bearerFormat: "JWT"
            },


            refreshCookie: {
                type: "apiKey",
                in: "cookie",
                name: "refreshToken"
            }

        }
    }
};


const swaggerOptions = {
    swaggerDefinition,

    apis: [
        path.join(__dirname, "./routes/*.js")
    ]
};


const swaggerSpec = swaggerJsdoc(swaggerOptions);


app.get("/swagger.json", (req, res)=>{
    res.json(swaggerSpec);
});


app.use(
    "/api/v1/documentation",
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec)
);



// Routes

app.use("/api/v1/user", userRouter);

app.use("/api/v1/landlord", landLordRouter);

app.use("/api/v1/admin", adminRouter);

app.use("/api/v1/agency", agencyRouter);

app.use("/api/v1/hr", hrRouter);

app.use("/api/v1/artisan", artisanRouter);

app.use("/api/v1/inspection", inspectionRouter);

app.use("/api/v1/saved", savedRouter);

app.use("/api/v1/notification", notificationRouter);

app.use("/api/v1/chat", chatRouter);

app.use("/api/v1/rental", rentalRouter);



// 404 handler

app.use((req,res,next)=>{

    next({
        message:`Route ${req.originalUrl} not found`,
        statusCode:404
    });

});


// Error handler

app.use((err,req,res,next)=>{

    res.status(err.statusCode || 500).json({

        message:err.message || "Internal Server Error"

    });

});




// Start server

const startServer = async()=>{

    try{

      const mongoose = require('mongoose');
mongoose.connect(process.env.MONGODB_URI).then(async () => {
    console.log('Connected to Database');
    await sequelize.authenticate();

        console.log("PostgreSQL connected");
        await sequelize.sync({ alter: true });

console.log("Tables created");
    await redisClient.connect();
    console.log("Redis connected");
    redisClient.ping().then(console.log).catch(console.error);
    server.listen(PORT, () => {
        console.log(`Server is listening to Port: ${PORT}`);
    });
})
    }catch(error){

        console.log(
            "Server startup failed:",
            error.message
        );

        process.exit(1);
    }

};


startServer();