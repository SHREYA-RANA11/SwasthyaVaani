
def article_payload(**overrides):
    payload = {
        "title": "Basic Hygiene Awareness",
        "category": "Hygiene",
        "language": "English",
        "summary": "Basic information about personal hygiene.",
        "content": (
            "Maintaining personal hygiene includes regular handwashing, "
            "clean drinking water, and keeping surroundings clean."
        ),
        "is_published": False,
    }
    payload.update(overrides)
    return payload


def test_health_worker_can_create_article(client, people):
    response = client.post(
        "/health-content/",
        json=article_payload(),
        headers=people["w"],
    )

    assert response.status_code == 201
    assert response.json()["title"] == "Basic Hygiene Awareness"
    assert response.json()["is_published"] is False


def test_admin_can_create_article(client, people):
    response = client.post(
        "/health-content/",
        json=article_payload(title="Admin Created Article"),
        headers=people["a"],
    )

    assert response.status_code == 201


def test_patient_cannot_create_article(client, people):
    response = client.post(
        "/health-content/",
        json=article_payload(),
        headers=people["p1"],
    )

    assert response.status_code == 403


def test_unauthenticated_user_cannot_access_content(client):
    response = client.get("/health-content/")

    assert response.status_code == 401


def test_patient_sees_only_published_articles(client, people):
    published = client.post(
        "/health-content/",
        json=article_payload(
            title="Published Hygiene Article",
            is_published=True,
        ),
        headers=people["w"],
    )
    draft = client.post(
        "/health-content/",
        json=article_payload(
            title="Private Hygiene Draft",
            is_published=False,
        ),
        headers=people["w"],
    )

    assert published.status_code == 201
    assert draft.status_code == 201

    response = client.get(
        "/health-content/",
        headers=people["p1"],
    )

    assert response.status_code == 200
    titles = [article["title"] for article in response.json()]

    assert "Published Hygiene Article" in titles
    assert "Private Hygiene Draft" not in titles


def test_patient_cannot_open_unpublished_article(client, people):
    created = client.post(
        "/health-content/",
        json=article_payload(title="Unpublished Test Article"),
        headers=people["w"],
    )

    article_id = created.json()["id"]

    response = client.get(
        f"/health-content/{article_id}",
        headers=people["p1"],
    )

    assert response.status_code == 404


def test_worker_can_publish_article(client, people):
    created = client.post(
        "/health-content/",
        json=article_payload(title="Article Ready for Publication"),
        headers=people["w"],
    )

    article_id = created.json()["id"]

    response = client.put(
        f"/health-content/{article_id}",
        json={"is_published": True},
        headers=people["w"],
    )

    assert response.status_code == 200
    assert response.json()["is_published"] is True


def test_patient_cannot_edit_article(client, people):
    created = client.post(
        "/health-content/",
        json=article_payload(title="Protected Article"),
        headers=people["w"],
    )

    article_id = created.json()["id"]

    response = client.put(
        f"/health-content/{article_id}",
        json={"title": "Unauthorized Change"},
        headers=people["p1"],
    )

    assert response.status_code == 403


def test_worker_can_delete_article(client, people):
    created = client.post(
        "/health-content/",
        json=article_payload(title="Article to Delete"),
        headers=people["w"],
    )

    article_id = created.json()["id"]

    deleted = client.delete(
        f"/health-content/{article_id}",
        headers=people["w"],
    )

    assert deleted.status_code == 204

    fetched = client.get(
        f"/health-content/{article_id}",
        headers=people["w"],
    )

    assert fetched.status_code == 404


def test_empty_update_is_rejected(client, people):
    created = client.post(
        "/health-content/",
        json=article_payload(title="Validation Test Article"),
        headers=people["w"],
    )

    article_id = created.json()["id"]

    response = client.put(
        f"/health-content/{article_id}",
        json={},
        headers=people["w"],
    )

    assert response.status_code == 422


def test_null_title_update_is_rejected(client, people):
    created = client.post(
        "/health-content/",
        json=article_payload(title="Null Validation Article"),
        headers=people["w"],
    )

    article_id = created.json()["id"]

    response = client.put(
        f"/health-content/{article_id}",
        json={"title": None},
        headers=people["w"],
    )

    assert response.status_code == 422


def test_patient_can_filter_published_content_by_language(client, people):
    client.post(
        "/health-content/",
        json=article_payload(
            title="Gujarati Health Awareness",
            language="Gujarati",
            is_published=True,
        ),
        headers=people["w"],
    )

    response = client.get(
        "/health-content/?language=Gujarati",
        headers=people["p1"],
    )

    assert response.status_code == 200
    assert all(
        article["language"] == "Gujarati"
        and article["is_published"] is True
        for article in response.json()
    )
