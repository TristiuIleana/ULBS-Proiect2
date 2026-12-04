FROM busybox:1.37.0

RUN mkdir -p /srv/www && printf 'OK\n' > /srv/www/index.html

USER 65534:65534
EXPOSE 8000
CMD ["httpd", "-f", "-p", "0.0.0.0:8000", "-h", "/srv/www"]
