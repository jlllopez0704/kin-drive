remote-homenest:
	sshfs jlllopez@SERVER_IP:/home/jlllopez/homenest ~/remote-homenest

unmount-home:
	fusermount3 -u ~/remote-homenest

.PHONY: backend frontend dev

backend:
	npm --prefix backend run dev

frontend:
	npm run dev

dev:
	make -j 2 backend frontend
