const https = require('https');
const fs = require('fs');

const url = "https://start.spring.io/starter.zip?dependencies=web,data-jpa,h2,security,validation&name=library&artifactId=library&javaVersion=21&bootVersion=3.4.3";

const file = fs.createWriteStream("library.zip");
https.get(url, function(response) {
  if (response.statusCode === 301 || response.statusCode === 302) {
    https.get(response.headers.location, function(res) {
      res.pipe(file);
      res.on('end', () => console.log('Downloaded.'));
    });
  } else {
    response.pipe(file);
    response.on('end', () => console.log('Downloaded.'));
  }
}).on('error', (e) => {
  console.error(e);
});
