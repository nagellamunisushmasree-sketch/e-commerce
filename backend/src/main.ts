
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  app.enableCors({
    //cors means if frontend send api request to backend then cors policy check after it will be allowed and it can access 
    origin: (origin, callback) => {
      //where the browser request is coming
      const allowedOrigins = [
        /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/,
        /^http:\/\/\d+\.\d+\.\d+\.\d+(?::\d+)?$/,
        //regex expression is used to check the url path matching particular pattern or not
      ];
      const isAllowed = !origin || allowedOrigins.some((pattern) => pattern.test(origin));

      callback(null, isAllowed);
      //a function passed as the an argument to another function is called later to perform an action
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    //i used this method in this website if i not declare method  it will take a cors middleware onwords it will take default methods (get,head,put,post,patch)
    allowedHeaders: ['Content-Type', 'Authorization', 'Accept'],
    //if i not write this line it will take from cors middleware automatically reflects the headers by the browser
  });

  const uploadsDirectory = join(process.cwd(), 'uploads');
  //it return the current path {cwd}
  mkdirSync(uploadsDirectory, { recursive: true });
  //it handles to create a folder(directory) if exists it continue and if doesn't there it will create 
  //recursive:true means when the folder is exists it will continue
  //recursive:false means when the folder exists it will throw an error
  app.useStaticAssets(uploadsDirectory, { prefix: '/uploads' });
  //useStaticAssets is used to make the static files available through url files so that frontend can access them

  app.setGlobalPrefix('api');
  //commom prefix  to all controllers

  app.useGlobalPipes(
    //apply validation and data transformation to all incoming api request from one place
    new ValidationPipe({
      whitelist: true,
      //Removes properties that do not have validation decorators in the DTO.
      forbidNonWhitelisted: true,
      //if an api request in that body written and in dto that properties not there means that request may reject
      transform: true,
      //transfrom incoming values into expected types when possible
    }),
  );

  await app.listen(process.env.PORT || 3000, '0.0.0.0');

  console.log('Server running on http://localhost:3000');
}

void bootstrap();



// 1. NestJS application: Creates and initializes the backend application using AppModule.

// 2. CORS: Allows the React frontend to communicate with the NestJS backend from permitted origins.

// 3. Uploads folder: Creates a folder to store uploaded files, such as product images.

// 4. Static assets: Makes uploaded images accessible through URLs so the frontend can display them.

// 5. Global API prefix: Adds /api as a common prefix to all controller routes.

// 6. Validation Pipe: Validates incoming API request data globally.

// 7. Whitelist: Removes properties that are not defined in the DTO.

// 8. ForbidNonWhitelisted: Rejects requests containing extra properties.

// 9. Transform: Converts incoming values into expected data types when possible.

// 10. Listen: Starts the backend server on the configured port or port 3000.

// 11. Console message: Displays a message confirming that the server has started.