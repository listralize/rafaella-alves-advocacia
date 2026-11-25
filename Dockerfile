FROM nginx:alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html privacidade.html styles.css app.js quiz.js track.js robots.txt /usr/share/nginx/html/
COPY quiz /usr/share/nginx/html/quiz
COPY assets /usr/share/nginx/html/assets
EXPOSE 80
