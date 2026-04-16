# 3-5 Minute Architecture Demo Script

**Slide 1: Introduction (30 Seconds)**
"Hello! Today I'm going to demonstrate NexusExtract, our modern Document Extraction platform. 
The core problem we set out to solve was finding a way to ingest potentially massive documents like PDFs or invoices, and extract robust text structures without tying up our web server. If a user uploads a 500-page lease agreement, our API needs to respond in milliseconds, acknowledging the upload, while heavy parsing runs entirely out of band. Let's look at how we implemented this safely."

**Slide 2: Architecture & Async Flow (1 Minute)**
"Here's the architecture that achieves this. We are running a decoupled Async FastAPI backend. 
When a 'POST /upload' hits the API, the server instantly commits barebone metadata into a scalable PostgreSQL database. It then dispatches the UUID asynchronously to a Celery Worker node. The server responds `202 Accepted` to the client instantly.

Now, while the user goes to the dashboard, Celery picks up the queue from a Redis broker. The challenge here was syncing UI states without making frontend users reload or hit the big DB table iteratively. Our solution: *Redis Pub/Sub*. The Celery worker broadcasts lightweight JSON progress payloads (like 'parsing started', or '70% complete') over a Redis channel. We built a permanent automated Redis Listener inside FastAPI that subscribes to this channel. This listener gently updates a specific internal `jobs` DB table, ensuring the UI always gets real-time data efficiently."

**Slide 3: Real-time Demo - Upload & Pub/Sub (1 Minute)**
*(Share screen of the UI at `localhost:5173`)*
"Let's see it live. I'm dropping a sample invoice into the Uploader. 
*Click upload.* 
Notice how we seamlessly transition to the Detail page. Under the hood, Celery just transitioned the state from `queued` to `processing`. What you are seeing is the React frontend reliably hitting our lightweight `/progress/{id}` endpoint. As the Celery worker moves from step 4 (parsing) to step 6 (extraction), the Redis Listener captures the broadcast and saves it natively. On failure, we have a fast-track `Retry` API."

**Slide 4: Verification - Dashboard & Exports (1 Minute)**
"Once completed, the progress bar closes, and we've landed safely at the data view. The system has automatically mapped our AI's results into our completely isolated `results` table via an SQL Join relationship. I can freely update the Title or add 'Urgent' to my Keywords array here, hit 'Finalize', and lock the item. 

If we swap back over to our unified Dashboard, you'll see Server-Side sorting, search, and a complete tracker of everything in flight."

*(Click Export CSV)*
"And for our data scientists, direct dynamic IO streaming allows us to export to flat CSV structures for Excel or Pandas integrations. 

**Slide 5: Closing (30 Seconds)**
"This system is extremely scalable because no layer blocks another. The primary challenges we overcame were bridging SQLAlchemy's async connection pool inside FastAPI with Celery's inherently synchronous execution model by splitting our engines. We achieved lightning-fast tracking through Redis Pub/Sub, resulting in a premium, real-time user experience."
